/**
 * Pusoy Dos - PusoyDosSkylineTable.js - ban choi MANILA SKYLINE NIGHTS (mockup pd_table / pd_lead / pd_toast / pd_menu /
 * pd_leave, anh duyet 03/11/2026).
 *
 * `PusoyDosSkyline.table` = bang ham GHI DE len PusoyDosTable (xem dau PusoyDosTable.js): ham cung ten cua PusoyDosTable
 * giu lai duoi ten `_pt<ten>` (vd `_pt_syncHand`) de goi ve ban goc khi chi them mot buoc. Ham chi co o TgKit thi goi
 * `TgKit.table.<ten>.call(this)`. Luat / bot / tien KHONG doi - chi hinh, bo cuc, tieng:
 *   - nut MENU goc tren trai, vi "YOUR WALLET" goc tren phai, bang HAND / PER CARD cot trai;
 *   - ghe = vong chrome + bang ten (ten luon TRANG) + vi xu; bot co la dem so (lung chanh-den) canh avatar;
 *   - vung danh giua ban vien neon CHANH (di dau = vien XANH NGOC), ten bo tren, dong huong dan duoi;
 *   - nut PASS (tim) / PLAY (chanh) / HINT (bac), PEEK (xanh duong) cot phai, hop LEFT + SORT goc phai duoi;
 *   - the trang thai tren avatar theo bang mau luat 17 (PLAY chanh, PASS tim, DOS! hong, LAST CARD! cam).
 *
 * Toa do = diem thiet ke do THANG tren mockup (ban cat 1536x864 / 1,728), man 889x500. Man rong hon (20:9) thi moi
 * nhom theo neo ngang cua no: trai (ax 0), giua (0,5), phai (1).
 * Viet ES5 (SpiderMonkey cua JSB).
 */
(function () {

    var PDS = PusoyDosSkyline, PX = PDS.PX, COL = PDS.COL;

    PDS.add({
        // HUD (cut/man_tb.json tu tam tach Codex ip_hud / ip_seats / ip_zone)
        pds_tb_menu: { f: 'tb/menu_btn.webp', w: 90, h: 89 },
        pds_tb_wallet: { f: 'tb/wallet.webp', w: 397, h: 77 },
        pds_tb_info: { f: 'tb/info.webp', w: 357, h: 139 },
        pds_tb_peek: { f: 'tb/peek_on.webp', w: 260, h: 116 },
        pds_tb_peek_off: { f: 'tb/peek_off.webp', w: 247, h: 123 },
        pds_tb_left: { f: 'tb/left_box.webp', w: 155, h: 149 },
        pds_tb_sort: { f: 'tb/sort.webp', w: 129, h: 131 },
        pds_tb_mini: { f: 'tb/mini.webp', w: 88, h: 124 },
        pds_tb_zone: { f: 'tb/zone.webp', w: 675, h: 330 },
        pds_tb_zone_lead: { f: 'tb/zone_lead.webp', w: 774, h: 324 },
        pds_tb_pass: { f: 'tb/btn_pass_z.webp', w: 244, h: 102 },
        pds_tb_play: { f: 'tb/btn_play_z.webp', w: 332, h: 127 },
        // HINT ho phach + bong den (Codex k2_btns 04/11, ve cung to voi PASS / PLAY - anh: "nut hint mau xam ko hop li")
        pds_tb_hint: { f: 'tb/btn_hint_z.webp', w: 236, h: 91 },
        pds_tb_pass_off: { f: 'tb/btn_pass_off.webp', w: 239, h: 101 },
        pds_tb_play_off: { f: 'tb/btn_play_off.webp', w: 324, h: 116 },
        pds_tb_hint_off: { f: 'tb/btn_hint_off.webp', w: 239, h: 102 },
        // bang thong bao KHONG duoi (Codex k2_toast 04/11): huy chuong bong den ben trai, 3-slice ngang
        pds_tb_toast2: { f: 'tb/toast2.webp', w: 407, h: 78, ins: [68, 0, 41, 0] },
        // bong bong emoji canh avatar (Codex k2_bubble 04/11): than tim vien chrome + neon chanh, duoi goc duoi-trai
        pds_tb_emo_bubble: { f: 'tb/emo_bubble.webp', w: 253, h: 177 },
        // vong dem nguoc (Codex k2_timer 04/11): ranh toi; duong giua r 40 du = GIUA dai chrome vong avatar ghe minh /
        // trai / phai (37,8..42,2) - vong chay NGAY TREN vong avatar. 09/11 (luat chung vong dem: "luon la vong xanh la cay,
        // chuyen dan ve do"): 3 neon trang bac / ho phach / do -> MOT vong neon TRANG trung tinh Codex (pusoydos-reskin-art/
        // ring0911, cut_tmw.py: cung tam / dinh dai sang r 72,5 px nhu vong cu) - M._clockDraw nhuom ringCol(f).
        pds_tm_track: { f: 'tb/tm_track.webp', w: 175, h: 175 },
        pds_tm_white: { f: 'tb/tm_ring.webp', w: 175, h: 175 },
        pds_tb_pass_glow: { f: 'tb/btn_pass_glow.webp', w: 291, h: 138 },
        pds_tb_ring_me: { f: 'tb/ring_me.webp', w: 161, h: 162 },
        pds_tb_ring_l: { f: 'tb/ring_l.webp', w: 162, h: 162 },
        pds_tb_ring_t: { f: 'tb/ring_t.webp', w: 147, h: 149 },
        pds_tb_ring_r: { f: 'tb/ring_r.webp', w: 162, h: 162 },
        pds_tb_plate_me: { f: 'tb/plate_me.webp', w: 130, h: 49 },
        pds_tb_plate_l: { f: 'tb/plate_l.webp', w: 138, h: 49 },
        pds_tb_plate_t: { f: 'tb/plate_t.webp', w: 132, h: 48 },
        pds_tb_plate_r: { f: 'tb/plate_r.webp', w: 147, h: 49 },
        pds_tb_pill_me: { f: 'tb/pill_me.webp', w: 158, h: 57 },
        pds_tb_pill_l: { f: 'tb/pill_l.webp', w: 186, h: 52 },
        pds_tb_pill_t: { f: 'tb/pill_t.webp', w: 180, h: 55 },
        pds_tb_pill_r: { f: 'tb/pill_r.webp', w: 189, h: 52 },
        // the trang thai (Codex ip_tags, x0,38 to the -> co tren ban)
        pds_tag_play: { f: 'tag/tag_play.webp', w: 143, h: 74 },
        pds_tag_pass: { f: 'tag/tag_pass.webp', w: 141, h: 74 },
        pds_tag_lead: { f: 'tag/tag_lead.webp', w: 157, h: 74 },
        pds_tag_last: { f: 'tag/tag_last.webp', w: 162, h: 76 },
        pds_tag_dos: { f: 'tag/tag_dos.webp', w: 150, h: 72 },
        pds_tag_x2: { f: 'tag/tag_x2.webp', w: 167, h: 83 },
        pds_tag_x3: { f: 'tag/tag_x3.webp', w: 192, h: 120 },
        pds_tag_bubble: { f: 'tag/bubble.webp', w: 100, h: 91 },
        // bang MENU 4 dong + cong tac SOUND (Codex ip_menu2 / sw)
        pds_ui_menu4: { f: 'ui/menu4.webp', w: 514, h: 486 },
        pds_ui_sw_on: { f: 'ui/sw_on.webp', w: 169, h: 95 },
        pds_ui_sw_off: { f: 'ui/sw_off.webp', w: 146, h: 69 }
    });

    var WHITE = cc.color(255, 255, 255);
    var SH = cc.color(6, 18, 4);                // bong chu tren ni xanh / tam toi
    var GOLD = COL.win;
    var DOS_CARD = 14;                          // 2 RO: chat 1 (ro) x 13 + hang 1 (A = 0) - CardDefs
    var TAG_ROT = 7731;

    function has(k) { var a = TonkUi.IMG[k]; return !!(a && PDS.hasFile(a.f)); }
    function snd(name, i) { PDS.snd(name, i); }
    function T(s, size, o) { return PDS.text(s, size, o); }

    /**
     * Hinh hoc (diem thiet ke, man 889x500) - do tren mockup pd_table / pd_lead / pd_toast (cut_any.py, meas_t.py).
     * ax = neo ngang khi man rong hon 889.
     */
    var G = {
        menu: [55.3, 458.3],
        wallet: [706.3, 471.1], walletNum: [43.1, 2.6, 14.5], walletCoin: [29.8, 3.4],
        info: [109.7, 236.1], infoK: [-78.5, 15.6, 13], infoV: [77.8, 15.6, 15.3],
        info2K: [-79.6, -13.0, 12.8], info2V: [80.7, -12.1, 14.9],
        left: [835.9, 138.6], leftNum: [0.9, 2.3, 28],
        sort: [835.6, 60.2],
        peek: [807.3, 248.8],
        zone: [445.3, 279.8], head: [445.6, 350.1, 14.5], foot: [445.3, 220.8, 14.6], headW: 160, footW: 236,
        // vung di dau (mockup pd_lead): tam chu tren rong hon, dai chu duoi nam NGOAI vung
        lead: { c: [444.7, 283.3], head: 353.6, foot: 210.4, headW: 270, footW: 395 },
        // 5 la giua vung: tam (x tu tam man), co, buoc, nghieng / la, ha thap / (lech tam)^2
        // 05/11 (anh: "La bai danh ra tren ban cho to hon, van phai dam bao nhieu la khong bi tran ra ngoai"): S 0,76 -> 0,94
        // (+24 %). Long vung (do tren tb/zone.webp: giua dai chu tren va dai chu duoi) y 229,2..340,4, x 279..611: bo 5 la
        // nghieng it hon (5 -> 3,5 do / la, ha 2,2 -> 1,3) cho vua chieu cao: la giua dinh 336,7, la ria day 232,8; ngang
        // 5 la ~295 du (buoc 49 -> 54, van lo chi so goc moi la).
        mid: { y: 289.2, S: 0.94, step: 54, rot: 3.5, drop: 1.3 },
        btn: { pass: [291.7, 158.0], play: [444.2, 159.7], hint: [596.6, 157.7] },
        hand: { y: 64.3, S: 0.88, L: 168, R: 787 },
        // nut emoji: TREN-PHAI vong avatar minh nhu Gin (GV.emoBtn d 42 / dx 58 / dy 48) va Pusoy - lech so voi tam vong,
        // z tren ghe (ghe z 40..47); khong de len bang YOU (x 24..97) va dia dong ho (dinh y 129)
        emoji: { d: 42, dx: 62, dy: 54, z: 52 },
        // thong bao: giua vung danh, de len dai chu duoi (y foot) - khong gan ghe nao; co chu, le trai (huy chuong), le phai
        toast: { size: 15, padL: 36, padR: 13, minW: 226 },
        // vong dem nguoc: duong giua cach tam vong avatar (du) = giua dai chrome (do ring_*.webp: 37,8..42,2; ghe tren
        // 33,3..37,8) - ranh + neon phu kin vien chrome, khong lan vao mat (avatar r 37 / 32,5)
        clock: { r: 40.0, rTop: 35.6 },
        // 05/11 so giay GIUA avatar (luat chung game bai): co chu (ghe tren nho hon), lech doc, do toi dia (0..255), mau loe +
        // mau dia nhoe giay cuoi, tag action tra mau. 09/11 (luat chung): mau vong + so = ringCol(f) (ring: xanh la / vang /
        // do; f >= hold xanh tron, hold -> mid xanh -> vang, mid -> 0 vang -> do); so = mau vong nang `lift` ve trang.
        cd: { size: 28, top: 25, ty: 0.5, dim: 150,
              ring: [cc.color(76, 214, 106), cc.color(255, 204, 38), cc.color(255, 64, 56)], hold: 0.45, mid: 0.2, lift: 0.22,
              hot: cc.color(255, 238, 240), flash: cc.color(128, 14, 30), tag: 0x5d2 },
        nameSize: 12.7, chipSize: 12.5,
        // ghe: tam vong avatar, bang ten, vi xu (diem), duong kinh long vong (avatar), lech the trang thai, la dem so
        // 09/11 (anh: "vong quay chua ghep chuan voi avatar: phia tren de, phia duoi thua ... check cac game khac"): anh vien
        // chrome ring_*.webp co LO lech xuong 1,5..2,4 px anh so tam anh (vanh tren day hon vanh duoi) -> lo vien thap 0,9..1,6 du
        // so avatar + vong dem (cung tam ring) = vong dem lan vao mat avatar phia duoi, lo khe nen ban phia duoi avatar khi
        // khong dem. fo = lech dat anh vien (du) cho tam LO = tam avatar = tam vong dem (do harness pusoydos-reskin-art/fit0911).
        seat: {
            me: { k: 'me', ax: 0, ring: [56.4, 97.8], plate: [60.5, 151.9], pill: [68.3, 43.1], d: 74, tagDY: -27, fo: [-0.16, 1.63] },
            left: { k: 'l', ax: 0, ring: [74.1, 369.2], plate: [79.0, 423.3], pill: [74.4, 315.4], d: 75, tagDY: -24, fo: [-0.05, 1.44],
                    mini: [144.4, 368.6], miniK: 1 },
            // 05/11 (anh: "Bot tren cung: khi hien nhan (play/pass) thi nhan de vao slot tien, dat nhan nhu cac user khac"):
            // tagDY -33 -> nhan 379,5..416,1 de vi xu (373,2..396,5). Nhu ghe trai / phai: nhan nam NUA DUOI vong avatar,
            // mep duoi vua cham mep tren vi xu -> co 0,9 (vong ghe tren nho hon 0,9) + tam 396,5 + 16,5 = 413,0 (tagDY -17,8)
            top: { k: 't', ax: 0.5, ring: [355.6, 430.8], plate: [357.9, 479.2], pill: [353.9, 385.1], d: 65, tagDY: -17.8, fo: [0.21, 0.87],
                   tagK: 0.9, mini: [419.3, 428.8], miniK: 0.946 },
            right: { k: 'r', ax: 1, ring: [814.2, 369.2], plate: [813.4, 423.3], pill: [815.4, 315.4], d: 75, tagDY: -24, fo: [0.42, 1.38],
                     mini: [743.9, 368.6], miniK: 1 }
        },
        miniNum: [0.6, 1.2, 20],
        tagK: 1.0,
        // bai bot lo ra (PEEK / cuoi van): co, buoc, khoang cach tu mep la dem so
        reveal: { S: 0.52, step: 21, gap: 6 }
    };
    PDS.G_TABLE = G;

    /**
     * 09/12 iOS ngang (anh: "10 game bai ngang van chua co safezone"): khe tai tho / goc bo moi ben cua ban (PusoyDosSkyline
     * .safeX, Android = 0), nho san tren layer `_safeX`. Neo trai (ax 0) cong S, neo phai (ax 1) tru S, neo giua giu nguyen
     * -> menu, bang HAND / PER CARD, ghe trai / phai / minh, vi, PEEK, LEFT, SORT, mep tay bai doi vao; nen van phu kin.
     */
    function pdsSafe(layer) {
        var sx = layer._safeX;
        if (sx === undefined) sx = layer._safeX = PDS.safeX ? PDS.safeX() : 0;
        return sx;
    }

    /* ===================================================================== *
     * GHE
     * ===================================================================== */

    /**
     * Ghe Skyline - cung giao dien voi TgKit.seat ma PusoyDosTable / TgKit dung: avatar, avKey, ax/ay/dir/me/on, place,
     * placeMe, show, setAvatar, setName, setChips, setCount, setInfo, showPts/hidePts/pts, namePlate/name, chipPlate/
     * chipIcon/chip, turn, dealer, clkBase/clkProg/clkNum. Them: setTag(kind), setTurn(on), setPay(delta, mult),
     * setLeft(n, on), setLast(on), relayout().
     */
    /**
     * 05/11: nut so giay giua avatar (tao MOT lan / ghe) - dia toi = anh avatar_me (tron, alpha tron) co bang avatar ghe,
     * nhuom den + opacity G.cd.dim (khong DrawNode); so Inter Black (font so cua Skyline). An cho toi M._clockStart.
     */
    function cdNode(g, side) {
        var C = G.cd;
        var node = new cc.Node();
        var disc = TonkUi.icon('avatar_me', g.d, g.d);
        disc.setColor(cc.color(0, 0, 0));
        disc.setOpacity(C.dim);
        node.addChild(disc, 0);
        var num = T('', side === 'top' ? C.top : C.size, { black: true, color: numCol(ringCol(1)) });
        num.setPosition(0, C.ty);
        node.addChild(num, 1);
        node.setVisible(false);
        return { node: node, disc: disc, num: num, col: null, hot: false };
    }

    /**
     * 09/11 (anh, LUAT CHUNG game bai: "giu mau xanh den hon nua thoi gian roi moi bat dau doi mau"): mau vong dem nguoc
     * theo phan thoi gian CON lai f (1 -> 0) - f >= G.cd.hold (55 % thoi gian dau) xanh la tron, roi noi suy lien tuc
     * xanh -> vang (toi G.cd.mid) -> do (f = 0). Cung cong thuc Poker / Tonk / Gin (LUAT_AGENT_0911).
     */
    // 09/11 (phien chinh: crash Spades = rac JS MOI KHUNG tren SpiderMonkey arm64): _clockDraw chay MOI KHUNG -> ringCol / numCol
    // ghi vao object DUNG SAN (setColor JSB chep gia tri nen dung lai duoc), khong cc.color moi moi khung. Khong sua G.cd.ring[i];
    // ai can GIU mau qua khung sau thi tu chep (vd `_pdsCount` chep vao cd.col rieng tung ghe).
    var RC_OUT = cc.color(255, 255, 255), NC_OUT = cc.color(255, 255, 255);
    function ringCol(f) {
        var C = G.cd, R = C.ring;
        if (f >= C.hold) return R[0];
        var a, b, u;
        if (f >= C.mid) { a = R[1]; b = R[0]; u = (f - C.mid) / (C.hold - C.mid); }
        else { a = R[2]; b = R[1]; u = Math.max(0, f) / C.mid; }
        RC_OUT.r = Math.round(a.r + (b.r - a.r) * u);
        RC_OUT.g = Math.round(a.g + (b.g - a.g) * u);
        RC_OUT.b = Math.round(a.b + (b.b - a.b) * u);
        RC_OUT.a = 255;
        return RC_OUT;
    }
    /** Mau so giua avatar = mau vong nang G.cd.lift ve trang (do / vang dam doc ro tren dia toi), cung sac. */
    function numCol(col) {
        var k = G.cd.lift;
        NC_OUT.r = Math.round(col.r + (255 - col.r) * k);
        NC_OUT.g = Math.round(col.g + (255 - col.g) * k);
        NC_OUT.b = Math.round(col.b + (255 - col.b) * k);
        NC_OUT.a = 255;
        return NC_OUT;
    }
    PDS.ringCol = ringCol;

    function pdsSeat(layer, side, z) {
        var g = G.seat[side];
        var sv = { side: side, me: side === 'me', dir: side === 'right' ? -1 : 1, on: true, g: g, z: z };
        sv.avKey = sv.me ? 'avatar_me' : null;
        sv.avatar = TonkUi.icon('avatar_me', g.d, g.d);
        layer.addChild(sv.avatar, z);
        sv.chipPlate = PDS.img('pds_tb_pill_' + g.k);
        layer.addChild(sv.chipPlate, z);
        sv.chipIcon = new cc.Node();
        layer.addChild(sv.chipIcon, z);
        // 05/11 (anh chot luat chung game bai: "them so vao giua avatar khi dem nguoc"): SO GIAY CON LAI giua avatar ghe
        // dang dem, tren DIA TOI MO tron. Gan z + 1 TRUOC vien chrome (z + 1) -> dia de len mat avatar (z, ke ca avatar moi
        // cua setAvatar) nhung duoi vien chrome, bang ten / vi xu (z + 2..3), the trang thai (z + 6) va bong bong emoji.
        sv._cd = cdNode(g, side);
        layer.addChild(sv._cd.node, z + 1);
        sv.ring = PDS.img('pds_tb_ring_' + g.k);
        layer.addChild(sv.ring, z + 1);
        sv.namePlate = PDS.img('pds_tb_plate_' + g.k);
        layer.addChild(sv.namePlate, z + 2);
        sv.name = T('', G.nameSize, { color: WHITE, shadowColor: SH });
        layer.addChild(sv.name, z + 3);
        sv.chip = T('0', G.chipSize, { color: WHITE, shadowColor: SH, ax: 0 });
        layer.addChild(sv.chip, z + 3);
        // vanh sang den luot (anh vong Codex nhuom bac - luat 17: DEN LUOT = trang bac) + dong ho vong
        sv.turn = PDS.fx.additive(PDS.img('pds_fx_ring'));
        sv.turn.setColor(COL.turn);
        sv.turn.setVisible(false);
        layer.addChild(sv.turn, z - 1);
        // 04/11 (anh thu v3: "vong dem thoi gian cho sang ro hon nhu cac game khac"): cach Gin - RANH toi tron vong + vong
        // NEON voi dan theo chieu kim dong ho, nam NGOAI vien chrome. 09/11 (luat chung): MOT vong neon TRANG Codex
        // (pds_tm_white = tb/tm_ring.webp) nhuom ringCol(f) moi khi mau doi - thay 3 vong trang bac / ho phach / do nhay bac.
        // `clkProg` la NUT chua (TgKit chi setVisible / setPosition no); M._clockDraw lo phan tram + mau.
        sv.clkProg = new cc.Node();
        sv.clkPT = [];
        if (has('pds_tm_white')) {
            // 09/11: ranh tm_track co tam nhin thay lech +0,45 px anh (ngang) so vong tm_ring -> keo ve cho dong tam vong dem
            var tk = PDS.img('pds_tm_track');
            tk.setPosition(-0.45 * PX, 0.04 * PX);
            sv.clkProg.addChild(tk, 0);
            var pt = new cc.ProgressTimer(TonkUi.sprite('pds_tm_white'));
            pt.setType(0);
            pt.setReverseDirection(true);
            pt.setScale(PX);
            pt.setPercentage(100);
            pt.getSprite().setColor(ringCol(1));
            sv.clkProg.addChild(pt, 1);
            sv.clkPT.push(pt);
            sv.clkSpr = pt.getSprite();         // 09/11: giu san - _clockDraw khong goi getSprite moi khung
        } else {
            var rp = new cc.ProgressTimer(TonkUi.sprite('pds_fx_ring'));
            rp.setType(0);
            rp.setReverseDirection(true);
            rp.setPercentage(100);
            rp.getSprite().setColor(COL.turn);
            rp.setScale(1 / 0.88);
            sv.clkProg.addChild(rp, 1);
            sv.clkPT.push(rp);
        }
        sv.clkProg.setPercentage = function (p) { for (var j = 0; j < sv.clkPT.length; j++) sv.clkPT[j].setPercentage(p); };
        sv.clkProg.getSprite = function () { return { setColor: function () {} }; };
        sv.clkProg.setVisible(false);
        // z+1 sau vien chrome (de len vien), DUOI bang ten / vi xu chu (z+2, z+3): vong ghe tren cham day bang ten
        layer.addChild(sv.clkProg, z + 1);
        // 04/11 (anh chot cho Tongits + Pusoy Dos: "bo dong ho ma vong quay dem ngay tren avatar, ro va noi bat"): bo
        // dia so giay canh avatar minh. clkBase / clkNum = node AN gan vao ban (TgKit con goi setVisible / setPosition /
        // setString) - khong de node mo coi (JSB nha node khong co cha).
        sv.clkBase = new cc.Node();
        sv.clkBase.setVisible(false);
        layer.addChild(sv.clkBase, 0);
        // 05/11: clkNum = nut so giay GIUA avatar (sv._cd, da gan o tren) - M._clockStart / _clockStop bat tat, M._clockDraw
        // doi so; setString / setColor cua TgKit bo qua.
        sv.clkNum = sv._cd.node;
        sv.clkNum.setString = function () {};
        sv.clkNum.setColor = function () {};
        sv.dealer = new cc.Node();
        layer.addChild(sv.dealer, z - 1);
        // the trang thai (PLAY / PASS / DOS!) + vi tien cuoi van: node chua, dung lai moi lan doi
        sv.pts = new cc.Node();
        sv.pts.setCascadeOpacityEnabled(true);
        layer.addChild(sv.pts, z + 6);
        sv.pay = new cc.Node();
        sv.pay.setCascadeOpacityEnabled(true);
        layer.addChild(sv.pay, z + 7);
        // la dem so (bot): anh lung chanh-den + so trang; cam nhip khi con 1 la
        if (!sv.me) {
            sv.mini = new cc.Node();
            sv.mini.setCascadeOpacityEnabled(true);
            layer.addChild(sv.mini, 22);
            var mk = PDS.img('pds_tb_mini');
            mk.setScale(mk.getScale() * g.miniK);
            sv.mini.addChild(mk, 1);
            sv.miniNum = T('', G.miniNum[2] * g.miniK, { black: true, color: WHITE, shadowColor: cc.color(0, 0, 0) });
            sv.miniNum.setPosition(G.miniNum[0], G.miniNum[1]);
            sv.mini.addChild(sv.miniNum, 2);
            sv.miniGlow = PDS.fx.additive(PDS.img('pds_fx_cardglow'));
            sv.miniGlow.setColor(COL.last);
            var ma = TonkUi.IMG.pds_tb_mini;
            sv.miniGlow.setScaleX(ma.w * PX * g.miniK * 1.18 / TonkUi.IMG.pds_fx_cardglow.w);
            sv.miniGlow.setScaleY(ma.h * PX * g.miniK * 1.14 / TonkUi.IMG.pds_fx_cardglow.h);
            sv.miniGlow.setVisible(false);
            sv.mini.addChild(sv.miniGlow, 0);
            sv.mini.setVisible(false);
            sv.lastTag = new cc.Node();
            layer.addChild(sv.lastTag, 23);
            sv.miniW = ma.w * PX * g.miniK;
            sv.miniS = (ma.h * PX * g.miniK - 2 * PDS.PADU) / CardSprite.H;
        }
        sv.bubble = null;

        var X = function (x) {
            var sx = pdsSafe(layer);
            return x + ((layer.W || cc.winSize.width) - 889) * g.ax + (sx ? sx * (1 - 2 * g.ax) : 0);
        };
        sv.relayout = function () {
            sv.ax = X(g.ring[0]); sv.ay = g.ring[1];
            sv.avatar.setPosition(sv.ax, sv.ay);
            sv.ring.setPosition(sv.ax + g.fo[0], sv.ay + g.fo[1]);
            sv.turn.setPosition(sv.ax, sv.ay);
            // anh vong Codex (264 px): duong sang o ~0,88 ban kinh. Vanh den luot nam NGOAI vien chrome (x1,04), dong ho
            // vong trung vien chrome (sang dan theo vien).
            var ro = (TonkUi.IMG['pds_tb_ring_' + g.k].w - 6) * PX;
            sv.turn.setScale(ro * 1.04 / 0.88 / TonkUi.IMG.pds_fx_ring.w);
            sv.clkProg.setPosition(sv.ax, sv.ay);
            sv.clkNum.setPosition(sv.ax, sv.ay);     // 05/11: so giay giua avatar
            // vong neon: duong giua ban kinh G.clock.r (ghe tren: rTop) - anh Codex co duong giua 40 du o PX
            if (has('pds_tm_white')) sv.clkProg.setScale((side === 'top' ? G.clock.rTop : G.clock.r) / 40.0);
            else sv.clkProg.setScale(ro * 0.97 / TonkUi.IMG.pds_fx_ring.w);
            sv.clkProg._pdsS = sv.clkProg.getScale();
            sv.namePlate.setPosition(X(g.plate[0]), g.plate[1]);
            sv.name.setPosition(X(g.plate[0]) + 0.5, g.plate[1] - 0.3);
            sv.chipPlate.setPosition(X(g.pill[0]), g.pill[1]);
            var pw = TonkUi.IMG['pds_tb_pill_' + g.k].w * PX - 2 * PDS.PADU;
            sv.chip.setPosition(X(g.pill[0]) - pw / 2 + 29.4, g.pill[1] + 0.2);
            sv.chipIcon.setPosition(X(g.pill[0]) - pw / 2 + 12, g.pill[1]);
            sv.pts.setPosition(sv.ax, sv.ay + g.tagDY);
            sv.dealer.setPosition(sv.ax, sv.ay);
            if (!sv.me) {
                sv.mx = X(g.mini[0]); sv.my = g.mini[1];
                sv.mini.setPosition(sv.mx, sv.my);
                // LAST CARD! nam canh la dem so, phia trong ban
                var inward = (side === 'right') ? -1 : 1;
                sv.lastTag.setPosition(sv.mx + inward * (sv.miniW / 2 + 44), sv.my + (side === 'top' ? 0 : 0));
            }
            // vi tien cuoi van: canh vi xu phia trong ban (thang = de len vi xu)
            var pi = (side === 'right') ? -1 : 1;
            sv.payX = X(g.pill[0]) + pi * 92;
            sv.payY = g.pill[1];
        };
        sv.relayout();
        var parts = [sv.avatar, sv.ring, sv.namePlate, sv.name, sv.chipPlate, sv.chip];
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
        // luat 17 (anh duyet 4a): ten LUON trang - bo mau ghe TgKit.seatColor
        sv.setName = function (s) {
            sv.name.setString(s);
            PDS.fit(sv.name, TonkUi.IMG['pds_tb_plate_' + g.k].w * PX - 18);
        };
        sv.setChips = function (n) {
            sv.chip.setString('' + n);
            sv.chip.setScale(1);
            PDS.fit(sv.chip, TonkUi.IMG['pds_tb_pill_' + g.k].w * PX - 40);
        };
        sv.setCount = function () {};
        sv.setInfo = function (s) { sv.setChips(s); };
        /** The trang thai tren avatar: 'play' | 'pass' | 'dos' | 'lead' | null. Nay vao 0 -> 1,15 -> 1. */
        sv.setTag = function (kind) {
            sv.pts.removeAllChildren(true);
            sv._tag = kind || null;
            if (!kind || !has('pds_tag_' + kind)) { sv.pts.setVisible(false); return; }
            var t = PDS.img('pds_tag_' + kind);
            t.setScale(t.getScale() * (g.tagK || G.tagK));
            sv.pts.addChild(t);
            sv.pts.setVisible(true);
            sv.pts.stopAllActions();
            sv.pts.setScale(0.2);
            sv.pts.runAction(cc.sequence(cc.scaleTo(0.14, 1.15).easing(cc.easeSineOut()), cc.scaleTo(0.1, 1)));
        };
        sv.showPts = function (v) {
            var k = ('' + v).toLowerCase();
            sv.setTag((k === 'play' || k === 'pass' || k === 'dos' || k === 'lead') ? k : null);
        };
        sv.hidePts = function () {
            sv.setTag(null);
            sv.pay.removeAllChildren(true);
            sv.pay.setVisible(false);
            sv._ptsKind = null;
            sv.avatar.setColor(WHITE);
        };
        /** Den luot: vanh bac quanh vong avatar nhip tho. */
        sv.setTurn = function (on) {
            on = !!on && sv.on !== false;
            if (on === !!sv._turnOn) return;
            sv._turnOn = on;
            sv.turn.stopAllActions();
            sv.turn.setVisible(on);
            if (!on) return;
            sv.turn.setOpacity(255);
            sv.turn.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.55, 120), cc.fadeTo(0.55, 255))));
        };
        /** So la con lai tren la dem so (bot). */
        sv.setLeft = function (n, on) {
            if (!sv.mini) return;
            sv.mini.setVisible(!!on && n > 0);
            sv.miniNum.setString('' + n);
        };
        /** Con 1 la: la dem so vien CAM nhip + the LAST CARD! (luat 17: LAST CARD = cam). */
        sv.setLast = function (on) {
            if (!sv.mini) return;
            on = !!on;
            if (on === !!sv._lastOn) return;
            sv._lastOn = on;
            sv.miniGlow.stopAllActions();
            sv.miniGlow.setVisible(on);
            sv.miniNum.setColor(on ? COL.last : WHITE);
            sv.lastTag.removeAllChildren(true);
            if (!on) return;
            sv.miniGlow.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.45, 110), cc.fadeTo(0.45, 255))));
            if (has('pds_tag_last')) {
                var t = PDS.img('pds_tag_last');
                t.setScale(t.getScale() * 0.82);
                sv.lastTag.addChild(t);
                sv.lastTag.setScale(0.2);
                sv.lastTag.runAction(cc.scaleTo(0.25, 1).easing(cc.easeBackOut()));
            }
        };
        return sv;
    }
    PDS.seat = pdsSeat;

    /* ===================================================================== *
     * BANG HAM GHI DE PusoyDosTable
     * ===================================================================== */
    var M = PDS.table = PDS.table || {};

    /** x tren man 889 -> x that theo neo ngang `ax`. */
    M._pdsX = function (x, ax) {
        var sx = pdsSafe(this);
        if (ax === undefined) ax = 0.5;
        return x + (this.W - 889) * ax + (sx ? sx * (1 - 2 * ax) : 0);
    };

    /** Nut MENU vuong goc tren trai (mockup), khong lot bang. */
    M._tgSkin = function () {
        var self = this;
        if (this._hudBg) this._hudBg.setVisible(false);
        if (this._btnExit) this._btnExit.setVisible(false);
        if (this._coinTag) this._coinTag.setVisible(false);
        if (this._lbTitle) this._lbTitle.setVisible(false);
        this.W = this.W || cc.winSize.width;
        var a = TonkUi.IMG.pds_tb_menu;
        this._tgClose = TonkUi.iconButton(this, 'pds_tb_menu', a.w * PX, function () { snd('click'); self._tgMenu(); },
                                          CardTable.Z_HUD);
        this._tgClose.setPosition(this._pdsX(G.menu[0], 0), G.menu[1]);
    };

    /** Nen 5 ban Skyline (PusoyDosSkyline.tableBg: man rong chi gian dai giua). */
    M._buildFelt = function () {
        TonkUi.preload();
        this._tgBg = PDS.tableBg(this.W || cc.winSize.width, this.H || cc.winSize.height);
        this.addChild(this._tgBg, 0);
    };

    M._refreshSkin = function () {
        if (this._tgBg && this._tgBg.getParent()) this._tgBg.removeFromParent(true);
        this._tgBg = PDS.tableBg(this.W, this.H);
        this.addChild(this._tgBg, 0);
        var ch = this.getChildren(), i;
        for (i = 0; i < ch.length; i++) {
            if (ch[i] && ch[i]._applyFrame && ch[i].cardId !== undefined && !ch[i].faceUp) ch[i]._applyFrame();
        }
    };

    /** So co dau phay hang nghin (12,450) nhu mockup. */
    PDS.commas = function (v) {
        var s = '' + Math.abs(v | 0), out = '';
        while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
        return ((v | 0) < 0 ? '-' : '') + s + out;
    };

    /**
     * Vi goc tren phai: anh "YOUR WALLET:" + dong xu da ve san, so vang ben phai dong xu. Giu ten bien cu
     * (_coinPlate / _coinLb / _coinXY / _coinBump) - xu bay va refreshCoins dung chung.
     */
    M._tgCoinTopRight = function () {
        var x = this._pdsX(G.wallet[0], 1), y = G.wallet[1];
        if (!this._coinLb) {
            var box = new cc.Node();
            this.addChild(box, 6);
            this._coinBox = box;
            this._coinPlate = PDS.img('pds_tb_wallet');
            box.addChild(this._coinPlate, 0);
            this._coinIcon = new cc.Node();
            this._coinIcon.setPosition(G.walletCoin[0], G.walletCoin[1]);
            box.addChild(this._coinIcon, 1);
            var lb = T('', G.walletNum[2], { color: GOLD, shadowColor: cc.color(0, 0, 0), ax: 0 });
            lb.setPosition(G.walletNum[0], G.walletNum[1]);
            box.addChild(lb, 1);
            var set0 = lb.setString;
            lb.setString = function (v) { set0.call(lb, PDS.commas(v)); };
            this._coinLb = lb;
        }
        this._coinBox.setPosition(x, y);
        if (!this._walletBusy) this._coinLb.setString('' + CardProfile.coins());
        this._coinXY = { x: x + G.walletCoin[0], y: y + G.walletCoin[1] };
        this._coinBump = this._coinBox;
    };

    /** Vi dang dem len (_pdsWalletUp) thi refreshCoins khong nhay so (tranh so nhay lui / nhay toi giua chung). */
    M.refreshCoins = function () {
        if (this._walletBusy) return;
        TgKit.table.refreshCoins.call(this);
    };

    /**
     * So vi DEM tu `from` toi `to` (xu bay toi / thua tien), nay pop o cuoi (luat 20). Trong luc dem, refreshCoins
     * dung yen; dem xong dat lai dung so CardProfile.
     */
    M._pdsWalletUp = function (from, to) {
        var self = this, lb = this._coinLb;
        if (!lb || !lb.getParent()) return;
        this._walletBusy = (this._walletBusy | 0) + 1;
        lb.stopAllActions();
        lb.setScale(1);
        PDS.countUp(lb, from, to, 0.6, function (v) { return v; }, 0);
        lb.runAction(cc.sequence(cc.delayTime(0.85), cc.callFunc(function () {
            self._walletBusy = Math.max(0, (self._walletBusy | 0) - 1);
            if (!self._walletBusy) TgKit.table.refreshCoins.call(self);
        })));
    };

    /**
     * Giu so vi dung yen (on = true) tu luc cong / tru xu toi luc xu bay toi; tha (false) thi so ve dung. Tu tha sau
     * 6 s phong khi dong xu khong bao gio toi (doi man giua chung).
     */
    M._pdsHoldWallet = function (on) {
        var self = this;
        if (on) {
            if (this._wHold) return;
            this._wHold = true;
            this._walletBusy = (this._walletBusy | 0) + 1;
            this.scheduleOnce(function () { self._pdsHoldWallet(false); }, 6);
        } else if (this._wHold) {
            this._wHold = false;
            this._walletBusy = Math.max(0, (this._walletBusy | 0) - 1);
            if (!this._walletBusy) TgKit.table.refreshCoins.call(this);
        }
    };

    /**
     * Xu bay Skyline (luat 20, mau GinVegas.flyCoins): dong xu Codex 46 diem bung ra, xoay lat, bay cong ve dong xu
     * cua vi; moi dong cham vi: tieng xu + ca cum vi nay. `onLand` goi mot lan khi dong dau toi.
     */
    M._flyCoins = function (fromX, fromY, count, onLand) {
        var self = this;
        PDS.flyCoins(this, fromX, fromY, count, this._coinXY || { x: this.W - 60, y: this.H - 30 }, onLand,
                     function () { PDS.bump(self._coinBump || self._coinPlate); });
    };

    /**
     * Bang HAND / PER CARD cot trai (anh info.webp co san vach chia). `_tgHandLbl` = chu "1 OF 4" (dich bay cua
     * bang HAND n OF 4 giua ban, `_tgPopIn` khi doi van).
     */
    M._tgInfoLeft = function (rows) {
        var x = this._pdsX(G.info[0], 0), y = G.info[1];
        if (!this._infoNode) {
            var nd = new cc.Node();
            this.addChild(nd, 6);
            this._infoNode = nd;
            nd.addChild(PDS.img('pds_tb_info'), 0);
            var mk = function (g, ax) {
                var t = T('', g[2], { color: WHITE, shadowColor: SH, ax: ax });
                t.setPosition(g[0], g[1]);
                nd.addChild(t, 2);
                return t;
            };
            this._infoLb = [mk(G.infoK, 0), mk(G.infoV, 1), mk(G.info2K, 0), mk(G.info2V, 1)];
            this._tgHandLbl = this._infoLb[1];
        }
        this._infoNode.setPosition(x, y);
        var r0 = rows && rows[0], r1 = rows && rows[1];
        if (r0) { this._infoLb[0].setString(r0.k); this._infoLb[1].setString(r0.v); }
        if (r1) { this._infoLb[2].setString(r1.k); this._infoLb[3].setString(r1.v); }
        return { v: [this._infoLb[1], this._infoLb[3]] };
    };

    /** Cua hang / luat Skyline (PusoyDosSkylineShop.js / PusoyDosSkylineLobby.js) - chua co thi ban chung. */
    M._tgStore = function () {
        var self = this;
        if (PDS.openShop) {
            return PDS.openShop(this, {
                onChange: function () { self.refreshCoins(); self._refreshSkin(); },
                onClose: function () { self.refreshCoins(); }
            });
        }
        return TgKit.table._tgStore.call(this);
    };
    M._tgRules = function () {
        if (PDS.openRules) return PDS.openRules(this);
        return TgKit.table._tgRules.call(this);
    };

    /**
     * MENU tha (mockup pd_menu): bang kinh tim vien neon chanh 4 dong (menu4.webp: tui / loa / sach / cua da ve san)
     * ngay duoi nut MENU - SHOP / SOUND (cong tac ON/OFF) / GAME RULES / LEAVE GAME (do). Cham dong SOUND bat / tat ca
     * nhac lan tieng (CardSnd, luu theo may), bang VAN MO. Cham ngoai bang = dong. Ban test (TgKit.cheatOn) them nut
     * CHEAT duoi bang.
     */
    var MENU = { panel: [173.0, 314.5], btn: [55.3, 458.3], rows: [[121.5, 392.1], [122.7, 335.1], [126.7, 279.2], [127.3, 221.0]],
                 rowB: [[363.6, 440], [307.2, 363.6], [250.1, 307.2], [188, 250.1]], x0: 34, x1: 312, size: 19.5, dim: 110,
                 sw: [254.6, 333.9], swK: 0.9 };
    M._tgMenu = function () {
        var self = this, ox = this._pdsX(0, 0);
        var root = new cc.Node();
        this.addChild(root, CardTable.Z_POPUP);
        var dim = new cc.LayerColor(cc.color(0, 0, 0, 255), this.W, this.H);
        dim.setOpacity(0);
        dim.runAction(cc.fadeTo(0.12, MENU.dim));
        root.addChild(dim, 0);
        PDS.put(root, 'pds_tb_menu', MENU.btn[0] + ox, MENU.btn[1], 1);
        var a = TonkUi.IMG.pds_ui_menu4, ph = a.h * PX;
        // goc `box` = MEP TREN giua bang: bung xuong tu duoi nut MENU
        var top = MENU.panel[1] + ph / 2;
        var box = new cc.Node();
        box.setPosition(MENU.panel[0] + ox, top);
        root.addChild(box, 2);
        PDS.put(box, 'pds_ui_menu4', 0, -ph / 2, 0);
        var hasSnd = (typeof CardSnd !== 'undefined');
        var sw = null;
        var rows = [
            { label: 'SHOP', cb: function () { self._tgStore(); } },
            { label: 'SOUND', stay: true, sound: true, cb: function () {
                if (!hasSnd) return;
                var on = !(CardSnd.isOn('sfx') || CardSnd.isOn('music'));
                CardSnd.setOn('sfx', on);
                CardSnd.setOn('music', on);
                if (on) { CardSnd.play('click'); PDS.music('table'); }
                if (sw) { sw.on.setVisible(on); sw.off.setVisible(!on); }
            } },
            { label: 'GAME RULES', cb: function () { self._tgRules(); } },
            { label: 'LEAVE GAME', color: PDS.RED, cb: function () { CardTable.prototype.askLeave.call(self); } }
        ];
        var rects = [], i;
        for (i = 0; i < rows.length; i++) {
            var lb = T(rows[i].label, MENU.size, { black: true, color: rows[i].color || WHITE, shadowColor: cc.color(8, 8, 26), ax: 0 });
            lb.setPosition(MENU.rows[i][0] - MENU.panel[0], MENU.rows[i][1] - top);
            box.addChild(lb, 2);
            if (rows[i].sound) {
                var son = hasSnd && (CardSnd.isOn('sfx') || CardSnd.isOn('music'));
                sw = { on: PDS.img('pds_ui_sw_on'), off: PDS.img('pds_ui_sw_off') };
                sw.on.setScale(sw.on.getScale() * MENU.swK);
                sw.off.setScale(sw.off.getScale() * MENU.swK);
                sw.on.setPosition(MENU.sw[0] - MENU.panel[0], MENU.sw[1] - top);
                sw.off.setPosition(MENU.sw[0] - MENU.panel[0], MENU.sw[1] - top);
                sw.on.setVisible(son);
                sw.off.setVisible(!son);
                box.addChild(sw.on, 2);
                box.addChild(sw.off, 2);
            }
            var rb = MENU.rowB[i];
            rects.push(cc.rect(MENU.x0 + ox, rb[0], MENU.x1 - MENU.x0, rb[1] - rb[0]));
        }
        if (TgKit.cheatOn()) {
            var ch = PDS.button(root, 'dark', 'CHEAT', 120, function () { root.removeFromParent(true); self._tgCheat(); },
                                { size: 16, h: 40 });
            ch.setPosition(MENU.panel[0] + ox, top - ph - 24);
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
                    if (rows[k].stay) { rows[k].cb(); return; }     // SOUND: bat / tat tai cho, bang van mo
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
     * Hop hoi (LEAVE GAME? va moi confirmBox khac): popup Skyline (PusoyDosSkyline.askBox, mockup pd_leave /
     * pd_easier). LEAVE GAME? = cua thoat + dong canh bao do (leaveWarning, vd "40 COINS WILL BE LOST").
     */
    // do tren mockup pd_easier (diem, so voi tam khung 443,5 / 243)
    var EASY = { w: 463, h: 236, dy: -7.2, titleDY: -0.9, artY: 31.7, subY: -22.6, subSize: 21, btnY: -66, btnX: 100,
                 btnW: 173, btnSize: 26 };
    M.confirmBox = function (title, sub, onYes, onNo) {
        var leave = title === 'LEAVE GAME?';
        var easier = /EASIER/.test(title || '');
        var art = leave ? 'pds_ui_door' : (easier && has('pds_ui_gauge') ? 'pds_ui_gauge' : null);
        // TRY AN EASIER TABLE? (mockup pd_easier): khung to hon LEAVE, dong ho do giua, chu + nut to hon
        var E = easier ? EASY : null;
        var p = PDS.askBox(this, {
            title: title,
            warn: leave ? sub : null,
            art: art,
            yes: 'CONFIRM', no: 'CANCEL',
            onYes: onYes, onNo: onNo,
            w: E ? E.w : undefined, h: E ? E.h : undefined, dy: E ? E.dy : undefined, g: E || undefined
        });
        if (!leave && sub) {
            var s = T(sub, E ? E.subSize : 17.5, { bold: true, shadowColor: cc.color(8, 8, 26) });
            s.setPosition(0, E ? E.subY : (art ? PDS.ASK.subY - 4 : 8));
            PDS.fit(s, (E ? E.w : PDS.ASK.w) - 40);
            p.box.addChild(s, 3);
        }
        return p.node;
    };

    /**
     * Toast = BANG THONG BAO KHONG DUOI (Codex k2_toast 04/11): than tim vien chrome + neon ho phach, huy chuong bong
     * den ben trai, chu vang. Anh thu v3: "khi hint ma ko co nuoc di thi cau huong dan lai tro toi user tren cung" - bang
     * cu co mui nhon dat canh ghe tren nen trong nhu ghe tren noi. Gio nam GIUA VUNG DANH, de len dai chu duoi (ngay tren
     * day nut cua minh), khong gan ghe nao; ap cho MOI thong bao trong ban. Bang dang mo thi len tren bang, sat mep tren.
     */
    M._toast = function (msg, col) {
        // "<TEN> LEADS WITH THE 3 OF CLUBS" da nam tren tam chu cua vung di dau (mockup pd_lead): khong nhan doi
        if (/ LEADS? WITH THE /.test(msg || '')) return;
        if (this._toastNode && this._toastNode.getParent()) this._toastNode.removeFromParent(true);
        this._toastNode = null;
        var E = G.toast;
        var t = new cc.Node();
        t.setCascadeOpacityEnabled(true);
        var lb = T(msg, E.size, { black: true, color: col || GOLD, shadowColor: cc.color(0, 0, 0) });
        PDS.fit(lb, (this.W || 889) - 60 - E.padL - E.padR);
        var tw = lb.getContentSize().width * lb.getScaleX();
        var bg;
        if (has('pds_tb_toast2')) {
            var a = TonkUi.IMG.pds_tb_toast2;
            var bw = Math.max(E.minW, tw + E.padL + E.padR + 18);
            bg = PDS.slice9('pds_tb_toast2', bw, a.h * PX);
            lb.setPosition((E.padL - E.padR) / 2, 1);   // chu giua phan than ben phai huy chuong
        } else {
            bg = PDS.slice9('pds_ui_btn_dark', tw + 40, 34);
            lb.setPosition(0, 1);
        }
        t.addChild(bg, 0);
        t.addChild(lb, 1);
        var top = this._tgPopupOpen();
        t._tgToast = true;
        var lead = !!(this._zoneLead && this._zoneLead.isVisible());
        t.setPosition(top ? this.W / 2 : this._pdsX(G.zone[0]), top ? this.H - 76 : (lead ? G.lead.foot : G.foot[1]));
        this.addChild(t, top ? CardTable.Z_POPUP + 1 : CardTable.Z_HUD - 1);
        this._toastNode = t;
        var self = this;
        t.setScale(0.6);
        t.runAction(cc.sequence(
            cc.scaleTo(0.16, 1).easing(cc.easeBackOut()),
            cc.delayTime(1.5), cc.fadeOut(0.4),
            cc.callFunc(function () { if (self._toastNode === t) self._toastNode = null; }),
            cc.removeSelf()));
        // "... - PASS": nut PASS bung quang tim nhip (mockup pd_toast, anh Codex btn_pass_glow)
        if (/PASS/.test(msg) && this._btns && this._btns.pass && this._btns.pass.vis && has('pds_tb_pass_glow')) {
            if (this._passGlow && this._passGlow.getParent()) this._passGlow.removeFromParent(true);
            var g = PDS.img('pds_tb_pass_glow');
            g.setPosition(-0.6, -1.5);
            g.setOpacity(0);
            this._btns.pass.vis.addChild(g, 2);
            this._passGlow = g;
            g.runAction(cc.sequence(cc.fadeIn(0.15), cc.fadeTo(0.35, 150), cc.fadeTo(0.35, 255), cc.fadeTo(0.35, 150),
                                    cc.fadeTo(0.35, 255), cc.delayTime(0.3), cc.fadeOut(0.3), cc.removeSelf()));
        }
    };

    /**
     * Ban dung lan dau: ghe Skyline, vung danh, nut, hop LEFT, SORT, PEEK. Thay PusoyDosTable._build (giu ten bien
     * de cac ham luat dung chung: _seat, _btns, _btnSort, _lbOwner, _lbBadge, _dnHot).
     */
    M._build = function () {
        var self = this, i;
        this.W = cc.winSize.width; this.H = cc.winSize.height;
        this._dnHot = new cc.DrawNode();
        this.addChild(this._dnHot, 3);
        this._lb = { match: new cc.Node(), unit: new cc.Node() };

        // vung danh giua ban: vien chanh (thuong) / xanh ngoc (di dau) + vien sang khi keo la len
        this._zone = PDS.img('pds_tb_zone');
        this.addChild(this._zone, 4);
        this._zoneLead = has('pds_tb_zone_lead') ? PDS.img('pds_tb_zone_lead') : null;
        if (this._zoneLead) { this.addChild(this._zoneLead, 4); this._zoneLead.setVisible(false); }
        this._zoneHot = PDS.fx.additive(PDS.img('pds_tb_zone'));
        this._zoneHot.setOpacity(110);
        this._zoneHot.setVisible(false);
        this.addChild(this._zoneHot, 5);
        this._lbOwner = T('', G.head[2], { black: true, color: WHITE, shadowColor: SH });
        this.addChild(this._lbOwner, 6);
        this._lbTurn = T('', G.foot[2], { black: true, color: WHITE, shadowColor: cc.color(0, 0, 0) });
        this.addChild(this._lbTurn, 6);

        var sides = (this.n === 4) ? ['me', 'left', 'top', 'right'] : ['me', 'left', 'right'];
        this._seat = [];
        for (i = 0; i < this.n; i++) this._seat.push(pdsSeat(this, sides[i], 40));
        this._seat[0].setName('YOU');

        // hop LEFT (so la con lai cua minh)
        this._ptsBadge = PDS.img('pds_tb_left');
        this.addChild(this._ptsBadge, PusoyDosTable.Z_LABEL);
        this._lbBadge = T('13', G.leftNum[2], { black: true, color: COL.play, shadowColor: cc.color(0, 0, 0) });
        this.addChild(this._lbBadge, PusoyDosTable.Z_LABEL + 1);
        this._lastMe = new cc.Node();
        this.addChild(this._lastMe, PusoyDosTable.Z_LABEL + 2);

        this._btns = {};
        this._btns.pass = this._pdsBtn('pds_tb_pass', 'pds_tb_pass_off', function () { self._onPass(); });
        this._btns.play = this._pdsBtn('pds_tb_play', 'pds_tb_play_off', function () { self._onPlay(); });
        this._btns.hint = this._pdsBtn('pds_tb_hint', 'pds_tb_hint_off', function () { self._onHint(); });
        this._btns.peek = this._pdsBtn('pds_tb_peek', 'pds_tb_peek_off', function () { self._onPeek(); });
        this._btnSort = this._pdsBtn('pds_tb_sort', null, function () { self._onSort(); });

        this._clockBuild();
        this._layout(0);
        this._initTouch();
        PDS.music('table');
    };

    /**
     * Nut anh (chu da ve san tren anh): `offKey` = anh tat (Codex ip_btns), chua co thi lam toi anh sang. Cung giao
     * dien TgKit.button: setEnabled / isEnabled / setLabel / setAd / isAd. Bam luc tat KHONG goi cb.
     */
    M._pdsBtn = function (key, offKey, cb) {
        var a = TonkUi.IMG[key], w = a.w * PX, h = a.h * PX;
        var node = new cc.Node();
        node.setContentSize(w, h);
        node.setAnchorPoint(0.5, 0.5);
        node.setCascadeOpacityEnabled(true);
        var vis = new cc.Node();
        vis.setCascadeOpacityEnabled(true);
        vis.setPosition(w / 2, h / 2);
        node.addChild(vis);
        var on = PDS.img(key);
        vis.addChild(on, 0);
        var off = (offKey && has(offKey)) ? PDS.img(offKey) : null;
        if (off) { vis.addChild(off, 0); off.setVisible(false); }
        var en = true, ad = false;
        node.setEnabled = function (v) {
            v = !!v;
            if (v === en) return;
            en = v;
            if (off) { on.setVisible(en); off.setVisible(!en); }
            else { on.setColor(en ? WHITE : cc.color(120, 124, 132)); on.setOpacity(en ? 255 : 200); }
        };
        node.isEnabled = function () { return en; };
        node.vis = vis;
        node.setLabel = function () {};
        node.setAd = function (v) { ad = !!v; };
        node.isAd = function () { return ad; };
        PDS.touchIn(node, vis, w, h, function () { if (en && cb) cb(); });
        this.addChild(node, 8);
        return node;
    };

    M._layout = function (topPad) {
        this.topPad = topPad || 0;
        if (this._tgClose) this._tgClose.setPosition(this._pdsX(G.menu[0], 0), G.menu[1]);
        var W = cc.winSize.width, H = cc.winSize.height;
        this.W = W; this.H = H;
        this.us = 1;
        this.handY = G.hand.y;
        this.handS = G.hand.S;
        this.handL = this._pdsX(G.hand.L, 0);
        this.handR = this._pdsX(G.hand.R, 1);
        this.btnY = G.btn.play[1];
        this.midY = G.mid.y;
        this.midS = G.mid.S;
        this.ownerY = G.head[1];
        this.lineY = G.foot[1];
        this.toastY = G.foot[1];           // thong bao chung (TgKit) neu co: cung cho voi M._toast
        this.boxY = this.lineY;
        this.oppS = G.reveal.S;
        this.topY = G.seat.top.ring[1];
        this.seatY = G.seat.left.ring[1];
        for (var i = 0; i < this._seat.length; i++) this._seat[i].relayout();
        this._tgCoinTopRight();
        this._infoX = 10; this._infoTop = 262; this._infoW = 190;
        this._tgInfoLeft(this._infoRows(), 0);
        this._tgDeckN = 13 * this.n;       // chong bai chia (TgKit._tgDealFx)
        // tam chong bai chia = tam vung choi (giua hai tam chu tren / duoi) - luat 22, do tren harness
        this._tgDealDY = (G.head[1] + G.foot[1]) / 2 - G.mid.y - TgKit.DEAL_DECK_H / 2;
        var zx = this._pdsX(G.zone[0]);
        this._zone.setPosition(zx, G.zone[1]);
        if (this._zoneLead) this._zoneLead.setPosition(this._pdsX(G.lead.c[0]), G.lead.c[1]);
        this._zoneHot.setPosition(zx, G.zone[1]);
        this._lbOwner.setPosition(this._pdsX(G.head[0]), G.head[1]);
        this._lbTurn.setPosition(this._pdsX(G.foot[0]), G.foot[1]);
        this._btns.pass.setPosition(this._pdsX(G.btn.pass[0]), G.btn.pass[1]);
        this._btns.play.setPosition(this._pdsX(G.btn.play[0]), G.btn.play[1]);
        this._btns.hint.setPosition(this._pdsX(G.btn.hint[0]), G.btn.hint[1]);
        this._btns.peek.setPosition(this._pdsX(G.peek[0], 1), G.peek[1]);
        this._btnSort.setPosition(this._pdsX(G.sort[0], 1), G.sort[1]);
        var bx = this._pdsX(G.left[0], 1);
        this._ptsBadge.setPosition(bx, G.left[1]);
        this._lbBadge.setPosition(bx + G.leftNum[0], G.left[1] + G.leftNum[1]);
        this._lastMe.setPosition(bx, G.left[1] + 52);
        this._pdsEmoPos();
        if (this.state) this._syncAll(0);
    };

    /**
     * Nut emoji (mat cuoi): TREN-PHAI vong avatar minh, cung cho voi Gin / Pusoy (anh thu v3: "btn emoji de giong vi tri
     * voi cac game bai khac"), ~42 du, z tren ghe. Truoc nam duoi dia dong ho, sat mep duoi man.
     */
    M._emoInit = function () {
        var self = this;
        if (this._emoBtn && this._emoBtn.getParent()) this._emoBtn.removeFromParent(true);
        this._emoBtn = TonkUi.iconButton(this, 'emo_happy', G.emoji.d, function () { snd('click'); self._emoPick(); }, G.emoji.z);
        this._pdsEmoPos();
    };
    M._pdsEmoPos = function () {
        var sv = this._seat && this._seat[0];
        if (!this._emoBtn || !sv) return;
        this._emoBtn.setPosition(sv.ax + G.emoji.dx, sv.ay + G.emoji.dy);
    };

    /**
     * Emoji hien trong BONG BONG Skyline (Codex k2_bubble 04/11: than tim vien chrome + neon chanh, duoi nhon goc
     * duoi-trai) - anh thu v3: "box chat van cu" (dang la o vuong TgKit). Cach Gin / Pusoy: bong bong canh avatar,
     * duoi CHI VAO avatar, emoji to ~75 % long than; BUNG RA TU DAU DUOI, lac nhe, mo di. Ghe phai lat ANH (duoi ben
     * phai), emoji giu nguyen; ghe tren ha thap cho khoi tran mep tren. Toa do anh (du, so voi tam anh): EMO_BUB.tail =
     * mui duoi, .body = tam long than; .tip = cho dat mui duoi so voi tam vong avatar tung ghe.
     */
    var EMO_BUB = { tail: [-60.5, -45.9], body: [-0.1, 6.3], size: 52,
                    tip: { me: [36, 40], left: [44, 14], top: [42, -38], right: [-44, 14] } };
    M._emoShow = function (seat, key) {
        if (!has('pds_tb_emo_bubble')) return TgKit.table._emoShow.call(this, seat, key);
        var sv = this._seat ? this._seat[seat] : null;
        if (!sv || !TonkUi.IMG['emo_' + key]) return;
        if (sv.on === false) return;
        if (sv._emo) {
            try { if (sv._emo.getParent()) sv._emo.removeFromParent(true); } catch (e) { cc.log('PUSOYDOS: emoji cu da bi huy (bo qua)'); }
            sv._emo = null;
        }
        sv._emoLast = key;
        var t = EMO_BUB.tip[sv.side] || EMO_BUB.tip.left, fx = (sv.side === 'right') ? -1 : 1;
        // goc node = MUI DUOI (bung ra tu do); than bong bong lech (-tail) theo chieu lat
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        node.setPosition(sv.ax + t[0], sv.ay + t[1]);
        var bub = PDS.img('pds_tb_emo_bubble');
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

    /** Doi ten / avatar 3 doi thu theo bo 24 mat Skyline (ten di theo mat - research 16.3) roi ghep tran nhu cu. */
    M._newMatch = function () {
        var self = this, i;
        this.state = new PusoyDosState(this.seed, this.rules);
        var pers = CardBot.pickPersonas(this.n - 1, this.seed);
        this.bots = [null];
        for (i = 1; i < this.n; i++) this.bots.push(new PusoyDosBot(this.level, this.seed ^ (0x5eed * i), pers[i - 1]));
        this.net = [];
        for (i = 0; i < this.n; i++) this.net.push(0);
        this.handInMatch = 0;
        this.edgeLeft = 1;
        var pool = PDS.avPool ? PDS.avPool() : PDS.AV_POOL;
        this.avPool = pool;
        var first = !this._tgIds;
        var id = TgKit.rejoinIdentities(this._tgIds, this.seed, this.n, pool);
        for (i = 1; i < this.n; i++) id.names[i] = PDS.avName(id.avKeys[i]) || id.names[i];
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

    /** Tim duoc nguoi: avatar nay + vong song bac loe ra, bang ten noi len. */
    M._tgFoundFx = function (sv) {
        if (!sv || !sv.avatar) return;
        var s0 = sv.avatar.getScale() || 1;
        sv.avatar.stopAllActions();
        sv.avatar.runAction(cc.sequence(cc.scaleTo(0.14, s0 * 1.25).easing(cc.easeOut(2)),
                                        cc.scaleTo(0.22, s0).easing(cc.easeBackOut())));
        PDS.fx.shock(this, sv.ax, sv.ay, 47, 0.62, 0, COL.turn);
        if (sv.namePlate) this._tgPopIn(sv.namePlate);
        if (sv.name) this._tgPopIn(sv.name);
    };

    /* == dong ho: vanh bac quanh avatar + so giay giua avatar (05/11) ========= */

    M._clockStart = function (seat, dur) {
        this._clockStop();
        if (!this._seat || !this._seat[seat]) return;
        this._clk = { seat: seat, dur: dur, left: dur, t: 0 };
        var sv = this._seat[seat];
        sv.clkProg.setVisible(true);
        sv._tickLast = -1;
        // 05/11: so giay giua avatar - xoa nho de luot moi luon ve lai so + mau (09/11: + mau vong / vanh)
        sv._clkSecs = -1;
        sv._cdK = -1;
        sv._ringK = -1;
        sv._ringOp = -1;
        sv.clkNum.setVisible(true);
        this._clockDraw(1, dur);
        // 05/11 (luat chung game bai: avatar DUNG YEN khi dem - anh da bat loi "avatar nhun"): bo nhip nay avatar x1,12
        // luc vao luot; song bac (fx.shock, tu roi) giu nguyen.
        if (!sv._avS) sv._avS = sv.avatar.getScale() || 1;
        sv.avatar.stopAllActions();
        sv.avatar.setScale(sv._avS);
        sv.setTurn(true);
        // 09/11 (luat chung vong dem "luon la vong xanh la cay"): song loe dau luot cung mau vong (xanh, ringCol(1))
        PDS.fx.shock(this, sv.ax, sv.ay, CardTable.Z_HUD - 2, 0.55, 0, ringCol(1));
        // bot dang nghi: bong bong "..." trang canh avatar (mockup pd_tags)
        if (!sv.me && has('pds_tag_bubble')) {
            if (sv.bubble && sv.bubble.getParent()) sv.bubble.removeFromParent(true);
            var b = PDS.img('pds_tag_bubble');
            var bs = b.getScale() * 0.62;
            b.setPosition(sv.ax + (sv.side === 'right' ? -34 : 34), sv.ay + 30);
            if (sv.side === 'right') b.setScaleX(-bs); else b.setScaleX(bs);
            b.setScaleY(bs);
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
            if (sv.clkProg._pdsS) sv.clkProg.setScale(sv.clkProg._pdsS);
            sv.clkProg.setVisible(false);
            sv.clkNum.setVisible(false);
            if (sv._cd) {
                sv._cd.node.stopAllActions();
                sv._cd.hot = false;
                sv._cd.disc.stopAllActions();
                sv._cd.disc.setColor(cc.color(0, 0, 0));
            }
            sv.setTurn(false);
            if (sv.bubble) { if (sv.bubble.getParent()) sv.bubble.removeFromParent(true); sv.bubble = null; }
        }
    };

    /**
     * Vong dem nguoc NGAY TREN vong avatar (moi ghe co luot): neon voi dan theo chieu kim dong ho. CLOCK_WARN_SEC giay
     * cuoi: nhap nhay; luot minh them tic tac. Khong con dia so giay rieng (anh chot 04/11).
     * 09/11 (anh, LUAT CHUNG moi game bai: "vong quay dem nguoc o avatar: luon la vong xanh la cay, chuyen dan ve do, co so
     * dem nguoc giua avatar, mau so chuyen nhu mau vong" + "giu mau xanh den hon nua thoi gian roi moi bat dau doi mau"):
     * MOT vong neon trang nhuom LIEN TUC ringCol(f) - xanh tron f >= 0,45 roi xanh -> vang -> do (truoc: trang bac / ho
     * phach / do nhay bac o f 0,5 / 0,25); vanh sang den luot (sv.turn) cung mau vong - khong con vanh trang bac lo duoi vong.
     */
    M._clockDraw = function (f, rem) {
        var c = this._clk;
        if (!c) return;
        if (f < 0) f = 0; else if (f > 1) f = 1;
        var sv = this._seat[c.seat];
        if (!sv) return;
        // 09/11 (crash Spades - rac moi khung): khong cap phat moi khung (`(sv.clkPT || [])` cu tao mang moi khi thieu, mau =
        // object dung san), setColor / setOpacity xuong engine CHI KHI doi.
        var pt = sv.clkPT ? sv.clkPT[0] : null, col = ringCol(f), ck = col.r * 65536 + col.g * 256 + col.b;
        var warn = rem <= TgKit.CLOCK_WARN_SEC;
        if (pt) {
            pt.setPercentage(f * 100);
            var blink = warn && (Math.sin(c.t * 2 * Math.PI * TgKit.CLOCK_BLINK_HZ) <= 0), op = blink ? 120 : 255;
            if (sv._ringOp !== op) { sv._ringOp = op; pt.setOpacity(op); }
        }
        if (sv._ringK !== ck) {
            sv._ringK = ck;
            if (pt) (sv.clkSpr || pt.getSprite()).setColor(col);
            if (sv.turn) sv.turn.setColor(col);
        }
        // 05/11 (luat chung game bai): SO GIAY giua avatar - doi chu CHI KHI giay doi (09/11: mau CHI KHI mau doi), khong
        // doi moi khung. Giay cuoi: so loe sang + dia nhoe do moi giay thay cho nhip NHUN vong cu (vong om sat avatar nen
        // nhun doc ra la avatar to nho - anh chot: nhan bang mau / nhip sang, avatar dung yen).
        var secs = Math.max(0, Math.ceil(rem));
        if (sv._clkSecs !== secs || sv._cdK !== ck) {
            var pulse = (sv._clkSecs !== secs) && warn && secs > 0;
            this._pdsCount(sv, (sv._clkSecs !== secs) ? secs : null, numCol(col), pulse);
            sv._clkSecs = secs;
            sv._cdK = ck;
            if (pulse && sv.me && sv._tickLast !== secs) { sv._tickLast = secs; snd('tick'); }
        }
    };

    /**
     * Dat so (`secs` null = giu so cu) + mau `col` (= numCol(ringCol(f))). `pulse` (giay cuoi, moi giay mot lan): so loe
     * sang 0,16 s roi ve mau vong LUC DO (cd.col - mau van troi trong luc loe), dia nhoe do roi tat.
     */
    M._pdsCount = function (sv, secs, col, pulse) {
        var cd = sv._cd, C = G.cd;
        if (!cd) return;
        // 09/11: `col` la object dung san (numCol) - CHEP vao cd.col rieng ghe (callback tra mau 0,16 s sau doc no)
        if (!cd.col) cd.col = cc.color(255, 255, 255);
        cd.col.r = col.r; cd.col.g = col.g; cd.col.b = col.b;
        col = cd.col;
        if (secs !== null) cd.num.setString('' + secs);
        if (!pulse) { if (!cd.hot) cd.num.setColor(col); return; }
        cd.hot = true;
        cd.node.stopActionByTag(C.tag);
        cd.num.setColor(C.hot);
        var back = cc.sequence(cc.delayTime(0.16), cc.callFunc(function () { cd.hot = false; cd.num.setColor(cd.col); }));
        back.setTag(C.tag);
        cd.node.runAction(back);
        cd.disc.stopAllActions();
        cd.disc.setColor(C.flash);
        cd.disc.runAction(cc.tintTo(0.55, 0, 0, 0));
    };

    /* == dong bo hinh ======================================================== */

    /** Bo dang nam giua vung: quat nhe (nghieng + ha hai dau) nhu mockup, ten bo tren (trang). */
    M._syncCenter = function (dur) {
        var st = this.state, last = st.last, i;
        if (!last) { this._pdsHead(); return; }
        var n = last.cards.length, cx = this._pdsX(G.zone[0]);
        for (i = 0; i < n; i++) {
            var off = i - (n - 1) / 2;
            var sp = this._put(last.cards[i], cx + off * G.mid.step, G.mid.y - G.mid.drop * off * off, G.mid.S, true,
                               PusoyDosTable.Z_CARD + 10 + i, dur);
            var rot = off * G.mid.rot;
            sp.stopActionByTag(TAG_ROT);
            if (dur > 0) { var ra = cc.rotateTo(dur, rot); ra.setTag(TAG_ROT); sp.runAction(ra); }
            else sp.setRotation(rot);
            if (sp._pdsGlow) { sp._pdsGlow.removeFromParent(true); sp._pdsGlow = null; }
        }
        this._pdsHead();
    };

    /** Tam tieu de vung: "<TEN> - <BO>" khi co bo; luot di dau thi "YOU LEAD WITH THE 3 OF CLUBS" / "MARIA LEADS". */
    M._pdsHead = function () {
        var st = this.state, s = '';
        if (st && st.last) s = this.names[st.last.seat] + ' - ' + st.last.name;
        else if (st && !st.isHandOver() && !this._dealing && st.phase === 'PLAY' && this.handInMatch > 0) {
            var who = st.turn === 0 ? 'YOU LEAD' : this.names[st.turn] + ' LEADS';
            s = st.firstPlay ? who + ' WITH THE ' + PusoyDosState.cardName(st.lowest) : who;
        }
        this._lbOwner.setString(s);
        this._lbOwner.setColor(st && !st.last ? COL.lead : WHITE);   // luot di dau: chu xanh ngoc (mockup pd_lead)
        this._lbOwner.setScale(1);
        PDS.fit(this._lbOwner, st && st.last ? G.headW : (this._pdsLead && this._zoneLead ? G.lead.headW : 300));
    };

    /** Tay minh: nhu ban goc + la dang chon co vien CHANH sang (luat 17: PLAY = chanh). */
    M._syncHand = function (dur) {
        this._pt_syncHand(dur);
        var hand = this.state.hands[0], i;
        for (i = 0; i < hand.length; i++) {
            var sp = this.sp[hand[i]];
            if (!sp) continue;
            if (sp.getRotation()) { sp.stopActionByTag(TAG_ROT); sp.setRotation(0); }
            var on = this.sel.indexOf(hand[i]) >= 0;
            if (on && !sp._pdsGlow) sp._pdsGlow = PDS.fx.cardGlow(sp, COL.play);
            else if (!on && sp._pdsGlow) { sp._pdsGlow.removeFromParent(true); sp._pdsGlow = null; }
        }
    };

    M._oppCardPos = function (seat) {
        var sv = this._seat[seat];
        return { x: sv.mx, y: sv.my };
    };

    /**
     * Bot: la dem so (anh) + so la; giu MOT CardSprite up vo hinh dung cho la dem so (dich chia bai cua TgKit._tgDealFx).
     * Lo bai (PEEK / cuoi van) thi quat la ngua canh la dem so, phia trong ban.
     */
    M._syncOpp = function () {
        var st = this.state, s, i;
        var S = G.reveal.S, cw = CardSprite.W * S;
        for (s = 1; s < this.n; s++) {
            var sv = this._seat[s];
            var total = st.hands[s].length;
            var show = this.oppShow && this.oppShow[s];
            var want = show ? show.length : Math.min(1, total);
            var arr = this.oppSp[s];
            while (arr.length > want) { var g = arr.pop(); if (g.getParent()) g.removeFromParent(true); }
            var p = this._oppCardPos(s);
            while (arr.length < want) {
                var ns = new CardSprite(-1, false);
                ns.setCascadeOpacityEnabled(true);
                ns.setScale(sv.miniS);
                ns.setPosition(p.x, p.y);
                ns.setOpacity(0);
                this.addChild(ns, PusoyDosTable.Z_CARD);
                arr.push(ns);
            }
            if (show) {
                var n = want, inward = (sv.side === 'right') ? -1 : 1;
                var x0 = (inward > 0) ? p.x + sv.miniW / 2 + G.reveal.gap + cw / 2
                                      : p.x - sv.miniW / 2 - G.reveal.gap - cw / 2 - (n - 1) * G.reveal.step;
                for (i = 0; i < n; i++) {
                    arr[i].setCascadeOpacityEnabled(true);
                    arr[i].setOpacity(255);
                    arr[i].setScale(S);
                    arr[i].setLocalZOrder(PusoyDosTable.Z_CARD + i);
                    arr[i].moveTo(x0 + i * G.reveal.step, sv.my, 0.2);
                    if (arr[i].cardId !== show[i]) { arr[i].setCard(show[i], false); arr[i].flip(true); }
                    else if (!arr[i].faceUp) arr[i].flip(true);
                }
            } else if (arr.length) {
                arr[0].setOpacity(0);
                arr[0].setScale(sv.miniS);
                arr[0].setLocalZOrder(PusoyDosTable.Z_CARD);
                arr[0].stopAllActions();
                arr[0].setPosition(p.x, p.y);
                if (arr[0].faceUp || arr[0].cardId >= 0) arr[0].setCard(-1, false);
            }
            sv.setLeft(total, !this._dealing && this._handLive !== false);
            sv.setLast(total === 1 && !st.isHandOver() && !this._dealing);
        }
    };

    /** Ghe: vi xu tran (co dau), the trang thai song toi khi nuoc do het hieu luc, vanh den luot. */
    M._syncSeats = function () {
        var st = this.state, s;
        for (s = 0; s < this.n; s++) {
            var sv = this._seat[s];
            sv.setTurn(!!this._clk && this._clk.seat === s && !!st && !st.isHandOver());
            sv.setChips(TgKit.gold(this.net[s]));
            if (st && sv._ptsKind) {
                if (sv._ptsKind === 'pass' && !st.passed[s]) sv.hidePts();
                else if (sv._ptsKind === 'move' && !(st.last && st.last.seat === s)) sv.hidePts();
            }
        }
    };

    /** Dong huong dan duoi vung (mockup "BEAT THE STRAIGHT OR PASS"): trang; luot di dau cua minh = XANH NGOC. */
    M._setTurnLine = function (name, rest, col) {
        var s = (name ? name : '') + (rest || '');
        var lb = this._lbTurn;
        if (!lb) return;
        lb.stopAllActions();
        lb.setColor(col || WHITE);
        var dots = /\.\.\.$/.test(s);
        var base = dots ? s.slice(0, -3) : s;
        lb.setString(s);
        lb.setScale(1);
        PDS.fit(lb, this._pdsLead ? (this._zoneLead ? G.lead.footW : 360) : G.footW);
        if (dots) {
            var n = 0;
            lb.runAction(cc.repeatForever(cc.sequence(cc.callFunc(function () {
                n = (n + 1) % 4;
                lb.setString(base + ['', '.', '..', '...'][n]);
            }), cc.delayTime(0.35))));
        }
    };

    /** Vung di dau: vien XANH NGOC (luat 17: DI DAU = xanh ngoc), khong thi chanh. */
    M._pdsZoneLead = function (on) {
        on = !!on;
        this._pdsLead = on;
        if (this._zoneLead) { this._zoneLead.setVisible(on); this._zone.setVisible(!on); }
        else this._zone.setColor(on ? cc.color(150, 235, 255) : WHITE);
        // chu tren / duoi theo tam chu cua vung dang hien
        var L = (on && this._zoneLead) ? G.lead : null;
        if (this._lbOwner) this._lbOwner.setPosition(this._pdsX(G.head[0]), L ? L.head : G.head[1]);
        if (this._lbTurn) this._lbTurn.setPosition(this._pdsX(G.foot[0]), L ? L.foot : G.foot[1]);
    };

    M._syncInfo = function () {
        var st = this.state;
        this.refreshCoins();
        this._tgInfoLeft(this._infoRows(), 0);
        var mine = st.hands[0].length;
        this._lbBadge.setString('' + mine);
        var lastMe = mine === 1 && !st.isHandOver() && !this._dealing;
        this._lbBadge.setColor(lastMe ? COL.last : COL.play);
        if (lastMe !== !!this._lastMeOn) {
            this._lastMeOn = lastMe;
            this._lastMe.removeAllChildren(true);
            if (lastMe && has('pds_tag_last')) {
                var t = PDS.img('pds_tag_last');
                t.setScale(t.getScale() * 0.82);
                this._lastMe.addChild(t);
                this._lastMe.setScale(0.2);
                this._lastMe.runAction(cc.scaleTo(0.25, 1).easing(cc.easeBackOut()));
            }
        }
        var lead = !!(st && !st.last && !st.isHandOver() && !this._dealing && st.phase === 'PLAY');
        this._pdsZoneLead(lead);
        if (this._dealing) {
            this._setTurnLine('', 'DEALING...');
        } else if (st.isHandOver()) {
            var r = st.result;
            this._setTurnLine('', (r.winner === 0 ? 'YOU WIN' : this.names[r.winner] + ' WINS') + ' THE HAND', GOLD);
        } else if (st.turn !== 0) {
            this._setTurnLine(this.names[st.turn], ' IS THINKING...');
        } else if (st.firstPlay) {
            this._setTurnLine('', 'YOUR LEAD - PLAY THE ' + PusoyDosState.cardName(st.lowest) + ' IN YOUR FIRST COMBO', COL.lead);
        } else if (!st.last) {
            this._setTurnLine('', 'YOUR LEAD - PLAY ANY COMBO', COL.lead);
        } else {
            this._setTurnLine('', 'BEAT THE ' + st.last.name + ' OR PASS');
        }
        this._pdsHead();
    };

    /** Keo la len vung: vien sang chanh de len vung (khong ve DrawNode). */
    M._tgHotBox = function () { if (this._zoneHot) this._zoneHot.setVisible(true); };
    M._tgHotClear = function () { if (this._zoneHot) this._zoneHot.setVisible(false); if (this._dnHot) this._dnHot.clear(); };

    /** Chon / bo chon la: tieng nhac la. */
    M._toggle = function (card) {
        snd('pick');
        this._pt_toggle(card);
    };
    M._onSort = function () {
        snd('shuffle');
        this._pt_onSort();
    };
    M._onHint = function () {
        var before = this.sel.join(',');
        this._pt_onHint();
        if (this.sel.join(',') !== before) snd('pick');
    };

    /**
     * Ap nuoc: nhu ban goc, chi doi the trang thai (PLAY chanh / DOS! hong khi bo co 2 ro / PASS tim) va tieng
     * (toss; bo 5 la = meld); khoanh khac (DOS! / LAST CARD! / FOUR OF A KIND / STRAIGHT FLUSH) o PusoyDosSkylineShow.js.
     */
    M._apply = function (move, seat) {
        var self = this, ev, st = this.state;
        this.busy = true;
        this._tgHotClear();
        cc.log('PUSOYDOS: ghe ' + seat + ' ' + move.t + (move.cards ? ' ' + move.cards.join(',') : '') + ' (turn=' + st.turn + ')');
        try { ev = st.apply(move); }
        catch (e) {
            cc.log('PUSOYDOS: nuoc bi tu choi: ' + e);
            this._toast('' + e.message);
            this.busy = false;
            this._syncAll(PusoyDosTable.SNAP);
            this._step();
            return;
        }
        this._clockSync(st.turn + ':' + st.history.length);
        var sv = this._seat[seat];
        if (ev.type === 'play') {
            if (seat !== 0) this._botPlayFx(seat, ev.combo.cards);
            this.sel = [];
            sv.setTag(ev.combo.cards.indexOf(DOS_CARD) >= 0 ? 'dos' : 'play');
            sv._ptsKind = 'move';
            snd(ev.combo.kind === 'five' ? 'meld' : 'toss');
        } else {
            sv.setTag('pass');
            sv._ptsKind = 'pass';
        }
        this._syncAll(PusoyDosTable.FLY);
        var hold = (ev.type === 'play' && this._pdsMoment) ? (this._pdsMoment(ev, seat) || 0) : 0;
        this.scheduleOnce(function () { self._step(); }, (ev.out ? 1.0 : PusoyDosTable.BEAT) + hold);
    };

    /** Bot danh: la ngua sinh tai la dem so cua bot, _syncCenter bay chung vao vung. */
    M._botPlayFx = function (seat, cards) {
        var p = this._oppCardPos(seat), i;
        for (i = 0; i < cards.length; i++) {
            if (this.sp[cards[i]]) continue;
            var sp = new CardSprite(cards[i], true);
            sp.setScale(this._seat[seat].miniS || 0.6);
            sp.setPosition(p.x, p.y);
            this.addChild(sp, PusoyDosTable.Z_CARD + 30 + i);
            this.sp[cards[i]] = sp;
        }
    };

    /** Don ban: nhu ban goc + go vien chon, the LAST CARD!, vung ve chanh. */
    M._tgWipeBoard = function () {
        var i;
        this._pt_tgWipeBoard();
        for (i = 0; i < this._seat.length; i++) {
            if (this._seat[i].setLast) this._seat[i].setLast(false);
            if (this._seat[i].setLeft) this._seat[i].setLeft(0, false);
        }
        this._lastMeOn = false;
        if (this._lastMe) this._lastMe.removeAllChildren(true);
        this._pdsZoneLead(false);
        if (this._pdsFx) this._pdsFx.removeAllChildren(true);
    };

    /**
     * Chia bai (TgKit._tgDealFx lo hoat canh). 05/11 (anh: "Tieng chia bai leng keng khong giong tieng la bai"): truoc day
     * phat 'deal' (res/CardSnd/s_deal0..2, ngau nhien) moi 0,16 s - s_deal0 co mot not vang 9,2 kHz keo ~0,2 s, s_deal1/2
     * la tieng xoet cao 6,5-7,6 kHz -> nghe "leng keng". Gio phat 'toss' (s_toss0 / s_toss1: tieng la DAP xuong ban, ngan
     * 0,03 s, nang ve tan thap) xen ke, DUNG LUC la cham cho (la thu i cham luc DEAL_LEAD + GAP * i + DEAL_FLY, nhu
     * Tongits _tfDealSnd), khong day hon mot tieng moi 0,11 s. Xao bai ('shuffle') van o bang HAND n OF 4, xong truoc
     * khi chia. Action tao NGAY luc runAction (luat JSB).
     */
    var PDS_DEAL_SND_MIN = 0.11;
    M._tgDealFx = function (cb) {
        var self = this, N = 13 * this.n, i;
        var gap = TgKit.DEAL_GAP || 0.075, mx = TgKit.DEAL_MAX || 3.0;
        if (gap * N > mx) gap = mx / N;
        var t0 = (TgKit.DEAL_LEAD || 0.55) + (TgKit.DEAL_FLY || 0.26), acts = [], last = -1, prev = 0, k = 0;
        for (i = 0; i < N; i++) {
            var t = t0 + gap * i;
            if (last >= 0 && t - last < PDS_DEAL_SND_MIN - 1e-6) continue;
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
            if (self.getParent() && self.state) self._syncOpp();     // chia xong: hien la dem so cua bot
        });
    };
})();
