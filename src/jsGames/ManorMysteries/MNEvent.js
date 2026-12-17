// FILE: src/jsGames/ManorMysteries/MNEvent.js
/**
 * Giữ chân S6 (mockup gc_s6_christmas.png, duyệt 02/12): [8] sự kiện GIÁNG SINH Ở DINH THỰ - màn toàn cỡ: tranh đầu sảnh + Hale,
 * bảng tên Noel, khung tuyết (Codex g_ev_panel) với đường 10 vụ (xong = tick vàng, đang chơi = sáng, khoá = ổ khoá), quà ở vụ 5 / 10,
 * hàng 10 đồ trang trí sưu tầm (mỗi vụ giải 1 món, chưa có = bóng xám), viên "Còn n ngày n giờ", nút CHƠI phủ tuyết.
 * Vụ sự kiện: lv 'event/xmas2026' (pack levels/event/xmas2026.json), bàn khoác skin Noel (MNArt.skin = 'xmas').
 * Toạ độ = px màn mockup trái (568 x 986, y xuống) x KE = 1080 / 568, neo TY (dưới tai thỏ); khối dưới (đồ trang trí -> CHƠI) neo đáy.
 *
 *   MNEvent.open(owner);  MNEvent.LV;  MNEvent.next() -> idx vụ kế | 0;  MNEvent.GIFT[idx]
 */
var MNEvent = (function () {
    var C = MNArt.C, KE = 1080 / 568, LV = 'event/xmas2026';
    var NAVY = cc.color(22, 30, 56), IVORY = cc.color(253, 249, 238);
    var GIFT = { 5: { s: 3, h: 1 }, 10: { s: 5, h: 3 } };
    // nút vụ nằm trên đường tuyết của g_ev_panel (đo trên ảnh: hàng v 362 / 565 / 790 -> tờ y 359 / 460 / 571); hàng 1-3 / 4-6 / 7-10
    var NODE = [[154, 359], [284, 359], [415, 359], [415, 460], [284, 460], [154, 460], [111, 571], [212, 571], [314, 571], [415, 571]];
    var ORN = ['g_orn1', 'g_orn2', 'g_orn3', 'g_orn4', 'g_orn5', 'g_orn6', 'g_orn7', 'g_orn8', 'g_orn9', 'g_orn10'];

    function lab(str, capPx, col, o) {
        o = o || {};
        return MNArt.label(str, capPx * KE / (o.font === 'round' ? 0.71 : 0.74), col, { font: o.font || 'black', outline: o.outline, w: o.w, align: o.align });
    }
    function count() { return MNLevels.count(LV); }
    /** Vụ sự kiện đầu chưa giải (0 = xong hết / hết sự kiện). */
    function next() {
        var ev = MNProgress.event();
        if (!ev) return 0;
        for (var i = 1; i <= Math.min(ev.n, count()); i++) if (!ev.solved(i)) return i;
        return 0;
    }

    // ---------------------------------------------------------------- ảnh Noel tải riêng (anh 03/12 "ok làm đi")
    /*
     * Ảnh CHỈ màn / bàn sự kiện = nhóm lazy "xmas" của chính mục CDN ManorMysteries(_dev) (cdn-parts.json "lazy", cùng manifest /
     * kho blob, đẩy cùng publish-cdn.py game). Tải bằng bộ tải chung: CdnUpdater.hasPart / fetchPart / cancelPart (tên mục
     * 'ManorMysteries' - máy app test tự đổi sang _dev). Lần đầu bấm sự kiện mà chưa có -> popup tải (tiến độ byte, huỷ); lỗi /
     * mất mạng -> báo + THỬ LẠI, không vào màn thiếu ảnh. Đã có thì vào thẳng; nhóm đã tải được cập nhật cùng phần chính lúc bấm
     * ô game (bộ tải lo). Portal JS cũ không có fetchPart = tải cả gói lúc bấm ô -> coi như đã có.
     */
    var PART = 'ManorMysteries', SUB = 'xmas';
    function api() {
        return typeof CdnUpdater !== 'undefined' && CdnUpdater && typeof CdnUpdater.fetchPart === 'function' ? CdnUpdater : null;
    }
    /** Mọi file nhóm sub đã nằm trên máy (đường tìm của game)? Không dò được thì coi như có. */
    function filesHere(sub) {
        var list = MNArt.preloadList ? MNArt.preloadList(sub) : [], fu = typeof jsb !== 'undefined' && jsb.fileUtils ? jsb.fileUtils : null;
        if (!list.length || !fu || typeof fu.isFileExist !== 'function') return true;
        for (var i = 0; i < list.length; i++) { try { if (!fu.isFileExist(list[i])) return false; } catch (e) { return false; } }
        return true;
    }
    /** Nhóm lazy sub ('xmas' | 'map') đã có? Portal cũ (không fetchPart) tải cả gói lúc chạm ô -> có. */
    /*
     * Giả lập cho cheat (anh 12/12 "bảng cheat làm sẵn các cheat cần thiết để test"; chỉ trong phiên chạy, không lưu): noCh = mọi nhóm
     * chương c<n> coi như CHƯA tải (bản đồ hiện bản xem trước, chạm toà / lời dẫn hiện popup tải) tới khi lượt tải giả chạy xong;
     * off = mọi lượt tải (chương + Noel) báo mất mạng. RESET NHƯ NGƯỜI MỚI (cheat) bật noCh: như vừa cài lại app. Lượt giả chạy thanh tiến độ ~3 s rồi mới gọi fetchPart thật (file có sẵn thì xong ngay).
     */
    var sim = { noCh: false, off: false, got: {} };
    function isCh(sub) { return /^c\d+$/.test(sub) || sub === SUB; }     // nhóm tải sau: chương c<n> + Noel
    function simOn(sub) { return sim.off || (sim.noCh && isCh(sub)); }
    function hasPart(sub) {
        var A = api();
        if (!A) return true;
        if (sim.noCh && isCh(sub) && !sim.got[sub]) return false;
        // hasPart (so sha theo state của bộ tải) là chuẩn: file cũ / thiếu mục state = chưa có -> tải. Không dò file trên đĩa khi
        // có hasPart (máy 03/12: fileUtils nhớ đường dẫn đã tìm -> file đã xoá vẫn "có" -> vào màn trống). Chỉ API lỗi mới dò file.
        try { if (typeof A.hasPart === 'function') return !!A.hasPart(PART, { sub: sub }); } catch (e) { /* xuống dò file */ }
        return filesHere(sub);
    }
    function hasXmas() { return hasPart(SUB); }

    /*
     * Lượt tải mỗi nhóm (07/12, thêm nhóm 'map' = bản đồ chương): MỘT lượt fetchPart / nhóm dùng chung cho tải ngầm (prefetch) và popup
     * - popup mở lúc lượt ngầm đang chạy thì bám tiến độ của nó (không gọi fetchPart lần 2: CdnUpdater xếp hàng theo phần, popup sẽ đứng
     * 0 % tới khi lượt trước xong). Popup cần nhóm khác mà lượt NGẦM đang chạy -> huỷ lượt ngầm (cancelPart, phần đã tải giữ), tải nhóm
     * người chơi đang chờ trước; lượt ngầm chạy lại lần vào sảnh sau.
     */
    var jobs = {}, failAt = {};
    function job(sub, bg) {
        var A = api(), j = jobs[sub];
        if (j && !j.dead) { if (!bg) j.bg = false; return j; }
        if (!bg) for (var k in jobs) {
            if (jobs.hasOwnProperty(k) && jobs[k].bg && !jobs[k].dead) { jobs[k].dead = true; try { A.cancelPart(PART); } catch (e) { /* đã xong */ } }
        }
        j = { sub: sub, bg: !!bg, d: 0, t: 0, ls: [], t0: Date.now(), dead: false };
        jobs[sub] = j;
        var fin = function (err, info) {
            if (jobs[sub] === j) delete jobs[sub];
            j.dead = true;
            if (err && err !== 'cancelled') failAt[sub] = Date.now();
            var ls = j.ls; j.ls = [];
            for (var i = 0; i < ls.length; i++) { try { ls[i].done(err, info); } catch (e) { MNDiag.send('mn_part', 'cb loi ' + e); } }
        };
        if (simOn(sub)) {
            // lượt giả (cheat): off -> 1,5 s rồi 'offline'; noCh -> 10 nhịp 0,3 s tiến độ rồi gọi fetchPart thật; bị huỷ -> 'cancelled'
            var TOT = 1.6 * 1048576, k = 0;
            var tick = function () {
                if (j.dead) { fin('cancelled', { files: 1 }); return; }
                if (sim.off) { if (++k >= 5) { cc.log('MNCHEAT sim offline ' + sub); fin('offline', { files: 2 }); } else setTimeout(tick, 300); return; }
                j.d = Math.min(TOT, (++k) * TOT / 10); j.t = TOT;
                for (var i = 0; i < j.ls.length; i++) if (j.ls[i].prog) j.ls[i].prog(j.d, j.t);
                if (k < 10) { setTimeout(tick, 300); return; }
                sim.got[sub] = true;
                cc.log('MNCHEAT sim tai xong ' + sub);
                A.fetchPart(PART, { sub: sub }, null, function (err, info) { fin(err, info || { files: 2, bytes: TOT }); });
            };
            setTimeout(tick, 300);
            return j;
        }
        A.fetchPart(PART, { sub: sub }, function (done, total) {
            j.d = done; j.t = total;
            for (var i = 0; i < j.ls.length; i++) if (j.ls[i].prog) j.ls[i].prog(done, total);
        }, fin);
        return j;
    }
    /**
     * Tải ngầm nhóm sub nếu chưa có (sảnh, sau tutorial): không popup, lỗi / mất mạng thì im (thử lại sau >= 60 s). cb(ok) khi xong
     * (đã có sẵn -> cb(true) ngay, không gọi). Trả true nếu đã có.
     */
    function prefetch(sub, cb) {
        if (hasPart(sub)) { if (cb) cb(true); return true; }
        var j = jobs[sub];
        if (!j || j.dead) {
            if (failAt[sub] && Date.now() - failAt[sub] < 60000) return false;
            j = job(sub, true);
            j.ls.push({ done: function (err, info) {
                MNDiag.send('mn_part', sub + ' ngam ' + (err || 'xong') + ' ' + Math.round(((info && info.bytes) || 0) / 1024) + ' KB ' + (Date.now() - j.t0) + ' ms');
            } });
        }
        if (cb) j.ls.push({ done: function (err) { cb(!err && hasPart(sub)); } });
        return false;
    }
    /**
     * Bảo đảm có nhóm sub rồi cb(). Popup tải (dlPopup, chủ đề theo nhóm) hiện tiến độ byte; huỷ = đóng, không vào; lỗi = THỬ LẠI.
     * Trả true nếu vào thẳng (đã có).
     */
    function ensurePart(owner, sub, cb, skip) {
        if (skip || hasPart(sub)) { cb(); return true; }
        var A = api(), pop = null, t0 = Date.now(), alive = true, j = null;
        var start = function () {
            j = job(sub, false);
            pop.state('load', j.d, j.t);
            j.ls.push({ prog: function (done, total) {
                if (alive && pop) pop.state('load', done, total);
            }, done: function (err, info) {
                if (!alive) return;
                if (!err && hasPart(sub)) {
                    MNDiag.send('mn_' + sub, 'tai xong ' + Math.round(((info && info.bytes) || 0) / 1024) + ' KB ' + (Date.now() - t0) + ' ms' + (info && info.already ? ' (da co)' : ''));
                    // anh 03/12: hiện "Ready!" (thanh đầy lấp lánh) ~0,6 s rồi TỰ vào màn; chạm / PLAY trong lúc đó vào luôn
                    alive = false;
                    pop.state('ready');
                    pop.pop.layer.runAction(cc.sequence(cc.delayTime(0.6), cc.callFunc(go)));
                    pop.pop.onTouch = function (phase) { if (phase === 'ended') go(); return true; };
                    return;
                }
                if (err === 'cancelled') { alive = false; pop.close(); return; }
                MNDiag.send('mn_' + sub, 'loi ' + (err || 'thieu file') + ' sau ' + (Date.now() - t0) + ' ms');
                pop.state(err === 'offline' ? 'offline' : 'failed');
            } });
        };
        var went = false, go = function () { if (went) return; went = true; pop.close(); cb(); };
        pop = dlPopup(owner, {
            play: go,
            retry: function () { t0 = Date.now(); start(); },
            cancel: function () { alive = false; try { A.cancelPart(PART); } catch (e) { /* đã xong */ } pop.close(); }
        }, sub);
        start();
        return false;
    }
    function ensure(owner, cb) { return ensurePart(owner, SUB, cb); }
    /**
     * Popup tải ảnh Noel - dựng theo mockup anh duyệt 03/12 (manor-art/xm_dl/mock.png, 3 màn: đang tải / mất mạng / xong). Mảnh =
     * kit Codex nền trong suốt (tools/mn/dl_kit.py: g_dl_frame thân popup rỗng, g_dl_rib(_vi) ruy băng, g_dl_gift quà, g_dl_snow
     * người tuyết, g_dl_star sao, g_dl_rays / g_dl_halo tia + vành sáng lúc xong, thanh 3 lớp g_dl_bar_gr < ruột ProgressTimer g_dl_bar_fill / grey / full < viền g_dl_bar_rim) +
     * nút c_btn_red / c_btn_green (cùng kiểu mockup). Toạ độ = px màn mockup đo bằng script (gốc = tâm thân popup: x 238 / y 492,7
     * px màn 476 x 948), 1 px = K = 1080 / 476 đv. Chữ trên nền kem: xanh navy đậm của Manor (anh: không gần đen), canh theo tâm
     * CHỮ HOA (capDy). handlers: retry(), cancel(), play(). Trả { state(kind, done, total), close() }; kind 'load' | 'offline' |
     * 'failed' | 'ready'.
     */
    var DLK = 1080 / 476;
    // chủ đề popup theo nhóm: 'xmas' (mockup 03/12) | 'map' (bản đồ chương 07/12: cùng bố cục, kit Codex g_dm_* - khung không tuyết, ruy
    // băng CHAPTERS, dinh thự + bản đồ thay quà, Hale lo lắng thay người tuyết; mảnh cùng cỡ px với bản Noel -> dùng chung toạ độ)
    var DL_THEME = {
        xmas: { frame: 'g_dl_frame', rib: 'g_dl_rib', gift: 'g_dl_gift', snow: 'g_dl_snow', ledge: 'g_dl_ledge', load: 'dlLoad' },
        map: { frame: 'g_dm_frame', rib: 'g_dm_rib', gift: 'g_dm_house', snow: 'g_dm_hale', ledge: null, load: 'dlLoadMap', giftW: 640, sit: true }
    };
    function dlPopup(owner, handlers, sub) {
        var chN = /^c(\d+)$/.exec(sub), TH = DL_THEME[sub] || (chN ? DL_THEME.map : DL_THEME.xmas);      // nhóm chương 'c<n>' (12/12): chủ đề bản đồ
        var T = MNText.T, K = DLK, X = function (sx) { return (sx - 238) * K; }, Y = function (sy) { return (492.7 - sy) * K; };
        var p = new MNUi.Pop(owner, 1030, 1360, { panel: false, closable: false });
        p.onBack = function () { if (cur === 'ready') handlers.play(); else handlers.cancel(); };
        // khối thân giữa vùng an toàn như place(), nhưng mockup đặt thấp hơn tâm vùng 41 đv (đo dl_cmp.py ở 1080 x 2151): khai mép
        // trên dư 82 đv -> phần nhìn thấy xuống 41 đv, vẫn co vừa vùng ở máy thấp
        p.place(Y(195.4) + 4 + 82, Y(790.0) - 4);
        // thân: viền vàng + nỉ xanh + gờ tuyết + giấy kem (3 mảnh dọc: dải giấy giữa co cho khớp chiều cao mockup)
        var fr = MNPopups._slice3(TH.frame, 954 * (441 / 931) * K, (790.0 - 195.4) * K, 700, true, 128);
        p.add(fr, 0, Y((195.4 + 790.0) / 2), 1);
        var rib = MNArt.sprite(TH.rib); rib.setScale(943.9 / rib.getContentSize().width);
        p.add(rib, 0, Y(290.9), 7);
        var gift = MNArt.sprite(TH.gift); gift.setScale((TH.giftW || 584) / gift.getContentSize().width); p.add(gift, -12, Y(427.0), 3);
        var snow = MNArt.sprite(TH.snow); snow.setScale(488 / snow.getContentSize().width); p.add(snow, -10.2, Y(423.9), 3);
        if (TH.sit) {
            // không có gờ tuyết che chân: đáy vật (đáy alpha = đáy ảnh) ĐỨNG trên vạch vàng nỉ / giấy của khung (hàng 618 px khung)
            var trimY = Y(195.4) - 618 * (954 * (441 / 931) * K / 954);
            gift.setPositionY(trimY + MNArt.h(gift) / 2 - 2);
            snow.setPositionY(trimY + MNArt.h(snow) / 2);
        }
        // gờ tuyết tách (kitD, cùng toạ độ thân): đè lên chân quà / người tuyết như mockup (vùi trong tuyết); góc trái trên trong ảnh
        // thân = (56, 589) px, cỡ 844 x 70 -> tâm (478, 624) px thân, thân co q đv / px (dải đầu 700 px không co dọc)
        var q = 954 * (441 / 931) * K / 954;
        if (TH.ledge) { var ledge = MNArt.sprite(TH.ledge); ledge.setScale(q); p.add(ledge, (478 - 477) * q, Y(195.4) - 624 * q, 4); }
        // lúc xong (mockup màn 3, soát 03/12): quầng vàng mềm + CHÙM TIA (kitF Codex, tools/mn/dl_rays.py) toả từ sau THÂN quà ~ x 240 /
        // y 405 px, tia tới ~ 160 px (ảnh 400 px); tia nhuộm vàng (lõi trắng của ảnh thành vàng như mockup) + cộng sáng, quay chậm + thở; thanh đầy: quầng mềm
        // g_dl_glow2 + vành vàng g_dl_halo ôm viền (trộn thường: cộng sáng trên giấy kem thành trắng, mockup là quầng vàng)
        var glow1 = MNArt.sprite('g_dl_glow1'); glow1.setScale(620 / glow1.getContentSize().width, 330 / glow1.getContentSize().height);
        glow1.setVisible(false); p.add(glow1, X(240), Y(405), 2);
        var rays = MNArt.sprite('g_dl_rays'); rays.setScale(400 * K / rays.getContentSize().width); rays.setVisible(false); rays.setColor(cc.color(255, 196, 70));
        if (rays.setBlendFunc) rays.setBlendFunc(cc.SRC_ALPHA, cc.ONE); p.add(rays, X(240), Y(405), 2);
        var glow2 = MNArt.sprite('g_dl_glow2'); glow2.setScale(940 / glow2.getContentSize().width); glow2.setVisible(false); p.add(glow2, 0, Y(616.8), 4);
        // vành g_dl_halo: đường giữa vành trong ảnh 542 x 108 px (đo cột / hàng alpha đỉnh) -> đặt cách viền thanh ~ 17 đv ra ngoài, nhuộm vàng
        var halo = MNArt.sprite('g_dl_halo'); halo.setScale((352 * K + 34) / 542, (41 * K + 34) / 108); halo.setVisible(false); halo.setColor(cc.color(255, 214, 90));
        p.add(halo, 0, Y(616.8), 4);
        // thanh: viền ngoài mockup 352 x 41 px (đang tải / xong y 615,5; lỗi 632,5 vì chữ 3 dòng); rãnh + viền 3 mảnh ngang theo k
        var BW = 352 * K, BH = 41 * K, kb = BH / 139, barN = new cc.Node();
        barN.addChild(MNPopups._slice3('g_dl_bar_gr', BW - 14 * kb, 131 * kb, 120), 0);
        var fills = {}, mk = function (nm) {
            var sp = MNArt.sprite(nm), pt = typeof cc.ProgressTimer === 'function' ? new cc.ProgressTimer(sp) : sp;
            if (pt !== sp) { pt.setType(cc.ProgressTimer.TYPE_BAR); pt.setMidpoint(cc.p(0, 0.5)); pt.setBarChangeRate(cc.p(1, 0)); pt.setPercentage(0); }
            pt.setScale(kb); pt.setVisible(false); barN.addChild(pt, 1); fills[nm] = pt; return pt;
        };
        mk('g_dl_bar_fill'); mk('g_dl_bar_grey'); mk('g_dl_bar_full');
        barN.addChild(MNPopups._slice3('g_dl_bar_rim', BW, BH, 140), 2);
        p.add(barN, 0, Y(615.5), 5);
        // sao lấp lánh quanh thanh lúc xong (mockup màn 3)
        // sao: quanh thanh (mockup màn 3) + quanh quà (đo lưới mockup: 155,369 / 138,397 / 97,422 / 113,386 / 343,381 / 372,399 / 323,363 /
        // 392,435 / 342,410 px) (trên thân thanh không có sao như mockup); nhấp nháy (to / nhỏ + mờ / rõ) lệch nhịp
        var sparks = [], SP = [[100, 575, 45], [63, 588, 27], [380, 570, 45], [413, 588, 27], [63, 655, 22], [103, 677, 30], [392, 665, 30], [415, 655, 22], [372, 677, 27],
            [155, 369, 34], [138, 397, 40], [97, 422, 34], [113, 386, 20], [343, 381, 34], [372, 399, 40], [323, 363, 22], [392, 435, 22], [342, 410, 20]];
        for (var si = 0; si < SP.length; si++) {
            // g_dl_star (kitE, sao 4 cánh có quầng, lõi ~ 45 % ảnh) thay g_dl_spark cũ (cắt chạm mép); cỡ = cỡ sao mockup
            var sk = MNArt.sprite('g_dl_star', SP[si][2] * K / 0.45 / 2.2); sk.setVisible(false); p.add(sk, X(SP[si][0]), Y(SP[si][1]), 6); sparks.push(sk);
        }
        var cur = null, labs = [], info = null, btns = [], navy = C.navy;
        // dòng chữ canh tâm CHỮ HOA theo mockup (cy = px màn); fs cỡ chữ đv; co cùng tỉ lệ nếu dòng dài hơn lòng giấy (VI)
        var lines = function (str, fs, cys, font) {
            var L = String(str).split('\n'), made = [], k = 1, i;
            for (i = 0; i < L.length; i++) { var lb = MNArt.label(L[i], fs, navy, { font: font }); made.push(lb); k = Math.min(k, 860 / Math.max(1, MNArt.w(lb))); }
            for (i = 0; i < made.length; i++) {
                made[i].setScale(k);
                p.add(made[i], 0, Y(cys[Math.min(i, cys.length - 1)] + (i >= cys.length ? (i - cys.length + 1) * 29.5 : 0)) - MNPopups.capDy(font, fs * k), 6);
                labs.push(made[i]);
            }
        };
        var clear = function () {
            for (var i = 0; i < labs.length; i++) labs[i].removeFromParent(true);
            labs = [];
            for (var j = 0; j < btns.length; j++) { btns[j].node.removeFromParent(true); var q = p.buttons.indexOf(btns[j]); if (q >= 0) p.buttons.splice(q, 1); }
            btns = [];
            if (info) { info.removeFromParent(true); info = null; }
        };
        // nút: thân 3 mảnh (đầu tròn giữ tỉ lệ) + chữ kem viền tối, tâm chữ hoa = tâm nút
        var button = function (img, str, x, y, w, h, fs, cb) {
            var n = MNPopups._slice3(img, w, h, 150), b = MNPopups._nodeBtn(p, n, x, y, cb);
            var lb = MNArt.label(str, fs, C.cream, { font: 'black', outline: C.shadow });
            MNArt.fit(lb, w - 2 * 0.6 * h, h);
            lb.setPosition(w / 2, h / 2 - MNPopups.capDy('black', fs * lb.getScaleY()));
            n.addChild(lb, 3);
            btns.push(b);
            return b;
        };
        var showFill = function (nm, pc) {
            for (var k in fills) fills[k].setVisible(k === nm);
            if (fills[nm].setPercentage) fills[nm].setPercentage(pc);
        };
        var lastPc = 0;
        p.open();
        return {
            pop: p,
            state: function (kind, done, total) {
                var pc = total > 0 ? Math.min(100, Math.floor(100 * done / total)) : 0;
                if (kind === 'load') {
                    if (cur !== 'load') {
                        clear();
                        gift.setVisible(true); snow.setVisible(false);
                        lines(chN ? MNText.fmt(T.dlLoadCh, chN[1]) : T[TH.load], 65, [530, 563], 'black');
                        barN.setPositionY(Y(616.8));
                        button('c_btn_red', T.dlCancel, X(239), Y(711), 238 * K, 64 * K, 67, handlers.cancel);
                        info = MNArt.label('', 50, navy, { font: 'bold' });
                        p.add(info, 0, Y(657.8) - MNPopups.capDy('bold', 50), 6);
                    }
                    lastPc = Math.max(pc, cur === 'load' ? lastPc : 0);
                    showFill('g_dl_bar_fill', lastPc);
                    if (info._lb) info._lb.setString(total > 0 ? MNText.fmt(T.dlMB, lastPc, (done / 1048576).toFixed(1), (total / 1048576).toFixed(1)) : '');
                } else if (kind === 'ready') {
                    clear();
                    gift.setVisible(true); snow.setVisible(false);
                    lines(T.dlReady, 95, [547.3], 'black');
                    barN.setPositionY(Y(616.8));
                    showFill('g_dl_bar_full', 100);
                    glow2.setVisible(true);
                    for (var i = 0; i < sparks.length; i++) {
                        var s0 = sparks[i].getScaleX(), dl = (i * 0.137) % 0.6, tw = 0.45 + (i % 3) * 0.12;
                        sparks[i].setVisible(true); sparks[i].setScale(s0 * 0.4);
                        sparks[i].runAction(cc.repeatForever(cc.sequence(cc.delayTime(dl), cc.spawn(cc.scaleTo(tw, s0 * 1.15), cc.fadeTo(tw, 255)),
                            cc.spawn(cc.scaleTo(tw, s0 * 0.55), cc.fadeTo(tw, 110)), cc.delayTime(0.6 - dl))));
                    }
                    glow1.setVisible(true); rays.setVisible(true); halo.setVisible(true);
                    rays.runAction(cc.repeatForever(cc.rotateBy(20, 360)));
                    rays.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.6, 170), cc.fadeTo(0.6, 255))));
                    halo.setOpacity(215); halo.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.5, 130), cc.fadeTo(0.5, 215))));
                    button('c_btn_green', T.dlPlay, X(239), Y(711), 238 * K, 64 * K, 70, handlers.play);
                } else if (cur !== kind) {
                    clear();
                    gift.setVisible(false); snow.setVisible(true);
                    lines(kind === 'offline' ? T.dlOff : T.dlFail, 57, [525.8, 555.3, 584.8], 'black');
                    barN.setPositionY(Y(633.8));
                    showFill('g_dl_bar_grey', lastPc);
                    button('c_btn_green', T.dlRetry, -218, Y(708.2), 178 * K, 61 * K, 61, handlers.retry);
                    button('c_btn_red', T.dlCancel, 218, Y(708.2), 178 * K, 61 * K, 61, handlers.cancel);
                }
                cur = kind;
            },
            close: function () { p.closeFx(); }
        };
    }

    /** Mở màn sự kiện: có ảnh Noel (tải lần đầu) -> nạp trước nhóm 'chapter' + 'xmas' (viên "Đang tải" nếu chậm) -> màn. */
    function open(owner) {
        if (!MNProgress.event()) { MNPopups.toast(owner, MNText.T.evOver); return; }
        ensure(owner, function () {
            MNChapter.ready(owner, function () { MNChapter.ready(owner, function () { screen(owner); }, false, 'xmas'); });
        });
    }

    function screen(owner) {
        var T = MNText.T, ev = MNProgress.event();
        if (!ev) return null;
        var W = owner.W, TY = owner.TY, H = owner.H, cx = W / 2, ox = (W - 1080) / 2, B0 = owner.B || 0;
        var X = function (mx) { return ox + mx * KE; }, Y = function (my) { return TY - my * KE; };
        // màn dài hơn tờ (986 -> 1875 đv): khối dưới neo đáy, khung đường dời xuống 90 % phần dư (tranh đầu cao lộ thêm trời),
        // khe khung - tấm chỉ nới 10 % (không khoảng trống to - anh chê sảnh rời rạc 02/12)
        var ext = Math.max(0, TY - B0 - 986 * KE), YB = function (my) { return Y(my) - ext; }, YM = function (my) { return Y(my) - ext * 0.9; };
        var p = new MNUi.Pop(owner, W, H, { panel: false, dim: 255 });
        p._evScreen = true;
        p.box.setPosition(0, 0); p.fit = 1; p.box.setScale(1); p.box.setCascadeOpacityEnabled(true);
        p.open = function () { owner.pops.push(p); p.dim.runAction(cc.fadeTo(0.2, p.dimTo)); p.box.setOpacity(0); p.box.runAction(cc.fadeIn(0.22)); MNSound.play('popup'); return p; };
        p.closeFx = function (after) {
            if (p.closed || p._closing) return;
            p._closing = true;
            p.box.runAction(cc.fadeOut(0.18)); p.dim.runAction(cc.fadeOut(0.2));
            // nhạc Noel tắt khi rời màn; vào vụ (after = startCase) thì để bàn tự đổi sang nhạc Noel bàn, không chớp nhạc thường xen giữa
            if (!after) { try { MNSound.event('lobby', false); MNSound.music(true, 'lobby'); } catch (e) { /* im */ } }
            p.layer.runAction(cc.sequence(cc.delayTime(0.21), cc.callFunc(function () { p.close(); if (after) after(); })));
        };
        // nền: nỉ + tranh đầu sảnh (trên) + Hale ló sau bảng tên
        var felt = MNArt.sprite('bg_felt'), fs = felt.getContentSize(), fk = Math.max(W / fs.width, H / fs.height);
        felt.setScale(fk); felt.setPosition(cx, H / 2); p.box.addChild(felt, 0);
        MNArt.headTall(p.box, cx, TY + 40 - ext * 0.9, W, 1);
        // không khung vàng quanh màn (anh 02/12, như sảnh)
        var hl = p.art('hale_h1', 0, cx + 10 * KE, YM(95), 2); hl.setScale(150 * KE / hl.getContentSize().height);
        // HUD: BACK | khiên | bánh răng (như sảnh)
        var L = MNLobby.prototype.LO;
        p.button('b_back', L.back[2], ox + L.back[0], TY - L.back[1], '', function () { p.closeFx(); }, { sound: 'button', z: 40 });
        p._hud = MNLobby.hudRow(p.box, ox, TY - L.hud[1], 40);      // BACK | [LV] [khiên] | bánh răng như sảnh (03/12)
        p.button('t_gear', L.gear[2], ox + L.gear[0], TY - L.gear[1], '', function () { MNPopups.settings(owner, false); }, { sound: 'button', z: 40 });
        // khung tuyết + đường (tờ: 20..548 x 180..660, ép dọc 0,9) + bảng tên đè trên
        p.art('g_ev_panel', 528 * KE, X(284), YM(420), 3, 480 * KE);
        var tt = p.art('g_ev_title', 465 * KE, X(288), YM(236), 6);
        tt.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.4, tt.getScaleX() * 1.02, tt.getScaleY() * 1.02).easing(cc.easeSineInOut()),
            cc.scaleTo(1.4, tt.getScaleX(), tt.getScaleY()).easing(cc.easeSineInOut()))));
        // 10 nút vụ
        var nx = next(), n = Math.min(ev.n, count()), hit = [];
        for (var i = 1; i <= n; i++) {
            var q = NODE[i - 1], x = X(q[0]), y = YM(q[1]), done = ev.solved(i), cur = i === nx;
            var img = done ? 'g_nd_done' : cur ? 'g_nd_cur' : 'g_nd_lock', d = cur ? 86 : 70;
            var nd = p.art(img, d * KE, x, y, 7);
            if (cur) nd.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.8, nd.getScaleX() * 1.06), cc.scaleTo(0.8, nd.getScaleX()))));
            var nl = lab(String(i), cur ? 22 : 17, IVORY, { outline: C.shadow });
            p.add(nl, x, y + (cur ? 0 : 11) * KE, 8);
            if (GIFT[i]) {
                var gf = p.art('g_gift', 36 * KE, x + 34 * KE, y - 24 * KE, 9);
                if (done) { gf.setOpacity(150); p.art('g_check', 22 * KE, x + 44 * KE, y - 34 * KE, 10); }
                else gf.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(0.15, 8), cc.rotateTo(0.3, -8), cc.rotateTo(0.15, 0), cc.delayTime(1.4))));
            }
            hit.push({ i: i, x: x, y: y, r: 40 * KE, done: done, cur: cur });
        }
        // đồ trang trí sưu tầm (anh 02/12 "10 ornaments xếp lệch, bên trái đè mép"): tấm rộng ra 24..544 (tâm khung 284), 10 ô CHIA ĐỀU
        // trong mặt kem thật của tấm (c_nq_plate 242 x 108: mặt x 17..224, y 7..96 - đo màu; đầu tấm giữ tỉ lệ khi giãn ngang), mỗi món
        // canh giữa ô, cao <= 42 và rộng <= 88 % ô -> không món nào chạm mép / chạm nhau, hàng cân giữa tấm.
        // anh 03/12 (tờ manor-art/today0312/tm1.png cột C): tấm kéo dài xuống thêm 1 vạch + câu chỉ dẫn cách kiếm đồ trang trí
        // (chữ TTF navy 2 dòng), "Ends in" + CHƠI dời xuống nhường chỗ: tấm 655..815, viên giờ 823..863, CHƠI 873..963.
        // anh 09/12 ("Ornament phía trên bị chạm góc, 2 dòng chữ phía dưới chạm vành đáy"): tấm cao 184 (655..839, mặt 667..818),
        // hàng đầu 692 thụt vào khỏi góc bo (chữ fx0 + 40, viên giờ fx1 - 28), đồ trang trí 738, vạch 766, 2 dòng chỉ dẫn 789 (769..809).
        var PLX = 284, PLW = 520, PLH = 184, pk = PLH / 108, fx0 = PLX - PLW / 2 + 17 * pk, fx1 = PLX + PLW / 2 - (242 - 224) * pk;
        p.add(MNPopups._slice3('c_nq_plate', PLW * KE, PLH * KE, 50), X(PLX), YB(655 + PLH / 2), 5);
        p.art('g_snow', (PLW - 10) * KE, X(PLX), YB(652), 6, 30 * KE);          // tuyết mỏng trên mép tấm (như tờ)
        // hàng đầu tấm (anh 09/12, nhường chỗ nút CHƠI có tuyết + nhựa ruồi vẽ liền): "Ornaments n / 10" canh trái mặt tấm, viên
        // "Ends in" (đồng hồ + giờ) canh phải cùng hàng - trước đây viên giờ nằm riêng 1 hàng sát trên nút nên mọi trang trí nút đè lên
        var ot = lab(MNText.fmt(T.evOrn, ev.done, ev.n), 17, NAVY); MNArt.fit(ot, 170 * KE);
        p.add(ot, X(fx0 + 40) + MNArt.w(ot) / 2, YB(692), 7);           // canh trái (neo giữa: harness đo hộp chữ theo tâm)
        var TPW = 206, TPX = fx1 - 28 - TPW / 2;
        p.add(MNPopups._slice3('c_pill_time', TPW * KE, 34 * KE, 90), X(TPX), YB(692), 5);
        p.art('g_watch', 0, X(TPX - TPW / 2 + 24), YB(692), 6).setScale(24 * KE / MNArt.sprite('g_watch').getContentSize().height);
        var hrs = Math.floor(MNProgress.msToNextDay() / 3600000);
        var tl = lab(MNText.fmt(T.evLeft, ev.left, hrs), 14, IVORY, { outline: C.shadow }); MNArt.fit(tl, (TPW - 62) * KE);
        p.add(tl, X(TPX + 16), YB(692) + MNPopups.pillFaceY(34 * KE) - MNPopups.capDy(tl._font, tl._fs * tl.getScaleY()), 6);      // giữa mặt viên (chữ hoa)
        p._evTime = tl;
        var slot = (fx1 - fx0 - 12) / 10, orns = [];
        for (var k = 0; k < 10; k++) {
            var o = p.art(ORN[k], 0, X(fx0 + 6 + (k + 0.5) * slot), YB(738), 7), cs = o.getContentSize();
            o.setScale(Math.min(40 / cs.height, slot * 0.88 / cs.width) * KE);
            if (!ev.solved(k + 1)) { o.setColor(cc.color(70, 66, 62)); o.setOpacity(200); }
            orns.push(o);
            // anh 09/12 "trên dãy ô 5 và 10 nên có hộp quà đính kèm": món 5 / 10 kèm hộp quà nhỏ (cùng hộp quà ô 5 / 10 trên đường), luôn
            // sáng màu (phần thưởng sắp có), nép góc dưới-phải món
            if (k === 4 || k === 9) {
                var gq = p.art('g_gift', 18 * KE, X(fx0 + 6 + (k + 0.5) * slot + slot * 0.36), YB(738 + 13), 8);
                gq.setRotation(8);
            }
        }
        p._orn = { list: orns, face: [X(fx0), X(fx1)] };
        p.art('g_h4_rule', 440 * KE, X(PLX), YB(766), 6, 6 * KE).setOpacity(170);
        // anh 09/12 "Case 5 và 10 nên in đậm": chữ thường Merriweather Regular, "*Cases 5 and 10*" Black đỏ (màu hộp quà), tự xuống dòng
        var how = MNArt.rich(T.evHow.join(' '), 11.5 * KE / 0.74, NAVY, 450 * KE, 1.22, { bcol: C.red, center: true, keep: true });       // keep: cụm đậm không gãy dòng
        MNArt.fit(how, 450 * KE, 40 * KE);
        p.add(how, X(PLX), YB(789), 7);
        p._evHow = how;
        // CHƠI: anh 09/12 "button play trong event có đám tuyết bên trên không khớp, nhìn như ghép, decor thì làm cho đẹp" -> Codex vẽ
        // LIỀN nút + tuyết + trang trí thành 1 ảnh g_evplay (manor-art/lob0912/evbtn/v2), co ĐỀU; mặt xanh để trống, chữ PLAY (g_tx_play)
        // giữa phần mặt lộ. EB = số đo ảnh (px): viên ngoài x OX0..OX1, mép vàng trên RT / đáy RB, đỉnh trang trí TOP, mặt xanh FX / FY.
        // Viên cao 90 px tờ; đỉnh trang trí cách đáy tấm đồ trang trí (655 + 184 = 839) 3 px tờ; tâm viên ngang tâm cột (280).
        var EB = { W: 700, H: 315, OX0: 4, OX1: 695, RT: 112, RB: 310, TOP: 13, FX0: 33, FX1: 665, FY0: 126, FY1: 273 }, ek = 90 / (EB.RB - EB.RT);
        var gb = new cc.Node(), gw = EB.W * ek * KE, gh = EB.H * ek * KE;
        gb.setContentSize(cc.size(gw, gh)); gb.setAnchorPoint(0.5, 0.5); gb.setCascadeOpacityEnabled(true);
        var ebs = MNArt.sprite('g_evplay', gw); ebs.setPosition(gw / 2, gh / 2); gb.addChild(ebs, 1);
        var top = 655 + PLH + 3, my = top - EB.TOP * ek + EB.H / 2 * ek, mx = 280 + (EB.W / 2 - (EB.OX0 + EB.OX1) / 2) * ek;   // tâm ảnh (px tờ)
        MNPopups._nodeBtn(p, gb, X(mx), YB(my), function () { play(); });
        var efx = (EB.FX0 + EB.FX1) / 2 * ek * KE, efy = gh - (EB.FY0 + EB.FY1) / 2 * ek * KE, fh = (EB.FY1 - EB.FY0) * ek * KE;
        var tp = MNArt.sprite('g_tx_play');
        tp.setScale(Math.min(0.6 * (EB.FX1 - EB.FX0) * ek * KE / tp.getContentSize().width, 0.56 * fh / tp.getContentSize().height));
        tp.setPosition(efx, efy + 2); gb.addChild(tp, 3);
        p._playDeco = [ebs];
        p._playPill = { x: X(280), y0: YB(top - EB.TOP * ek + EB.RB * ek), y1: YB(top - EB.TOP * ek + EB.RT * ek) };
        if (nx) MNUi.Fx.breathe(gb, 0.03, 1.6, 0.4, [gb.getScaleX(), gb.getScaleY()]);
        var play = function (i) {
            i = i || nx;
            if (!i) { MNPopups.toast(owner, T.evAll); return; }
            p.closeFx(function () { if (owner.scene) owner.scene.startCase(LV, i); });
        };
        var down = null;
        p.onTouch = function (phase, x, y) {      // nút (BACK / bánh răng / CHƠI) tự xử; chạm nút vụ: xong / đang chơi = vào vụ, khoá = nhắc
            for (var b = 0; b < p.buttons.length; b++) {
                var bb = p.buttons[b];
                if (phase === 'began' && Math.abs(x - bb.x) < bb.w / 2 && Math.abs(y - bb.y) < bb.h / 2) { down = { btn: true }; return false; }
            }
            if (down && down.btn) { if (phase === 'ended') down = null; return false; }
            if (phase === 'began') { down = { x: x, y: y }; return true; }
            if (phase !== 'ended' || !down) return true;
            var d = down; down = null;
            for (var j = 0; j < hit.length; j++) {
                var h = hit[j];
                if (Math.abs(x - h.x) < h.r && Math.abs(y - h.y) < h.r && Math.abs(d.x - h.x) < h.r && Math.abs(d.y - h.y) < h.r) {
                    if (h.cur || h.done) { MNSound.play('button'); play(h.i); }
                    else { MNSound.play('wrong'); MNPopups.toast(owner, MNText.fmt(T.evLocked, h.i - 1)); }
                    return true;
                }
            }
            return true;
        };
        p.onBack = function () { p.closeFx(); };
        p.open();
        try { MNSound.event('lobby', true); MNSound.music(true, 'lobby'); } catch (e) { /* im */ }      // anh 15/12: nhạc Giáng sinh (mượn Skewer)
        p._hit = hit; p._play = play;
        return p;
    }

    /** Skin Noel trên bàn (mockup phải): tuyết phủ mép trên khung, 2 dây thông đèn dọc hai cạnh, nơ đỏ 2 góc trên. */
    function boardSkin(V, cx, cy, Fw) {
        var top = cy + Fw / 2;
        var sb = MNArt.sprite('g_snowbar', Fw * 1.0); sb.setPosition(cx, top - Fw * 0.012); V.addChild(sb, 16);
        for (var s = -1; s <= 1; s += 2) {
            var g = MNArt.sprite('g_garland', 0, Fw * 0.52); g.setPosition(cx + s * Fw * 0.5, cy + Fw * 0.16); V.addChild(g, 16);      // tâm trên mép ngoài khung: không che ô
            var bw = MNArt.sprite('g_bow', Fw * 0.09); bw.setPosition(cx + s * Fw * 0.46, top - Fw * 0.03); V.addChild(bw, 17);
        }
    }

    /**
     * Sau CASE SOLVED của vụ sự kiện (1,8 s, sau LÊN HẠNG nếu có): khung Noel - bảng tên sự kiện, tia xoay sau đồ trang trí vừa nhận,
     * "NHẬN ĐỒ TRANG TRÍ! n / 10", quà vụ 5 / 10 (+khiên +gợi ý, đã cộng lúc giải), nút NHẬN.
     */
    function reward(owner, r) {      // đv popup = đv màn 1080 (cỡ chữ ghi theo px tờ x2: lab nhân KE nên chia lại)
        var T = MNText.T, ev = MNProgress.event(), k = r.evOrn, g = r.evGift;
        var p = new MNUi.Pop(owner, 820, g ? 980 : 820, { closable: false });
        var top = (g ? 980 : 820) / 2;
        p.art('g_ev_title', 640, 0, top - 10, 9);
        var rays = p.art('c_rays', 520, 0, top - 330, 2); rays.runAction(cc.repeatForever(cc.rotateBy(24, 360)));
        var o = p.art(ORN[(k - 1) % 10], 0, 0, top - 330, 5); o.setScale(230 / o.getContentSize().height);
        MNUi.Fx.popIn(o, 0.15, undefined, 1.4);
        var t1 = lab(T.evGot, 26 / KE * 2, NAVY); MNArt.fit(t1, 600); p.add(t1, 0, top - 520, 6);
        var t2 = lab(MNText.fmt(T.evGotN, ev ? ev.done : k, ev ? ev.n : 10), 18 / KE * 2, NAVY, { font: 'round' }); MNArt.fit(t2, 640); p.add(t2, 0, top - 600, 6);
        if (g) {
            // anh 15/12 "đây là quà à, nên có action quà bay ra từ hộp, hiện như này cứ tưởng quà cuối ván": tấm quà trống, hộp quà
            // g_gift trồi lên giữa tấm, lắc 3 nhịp, bung (phóng + tan + lấp lánh + tiếng xu), khiên + bóng đèn bay vòng cung từ hộp
            // về chỗ, số +n nảy ra sau. Quà đã cộng lúc giải (MNBoard.submit) - đây chỉ là trình diễn
            var gy = top - 720, D0 = 0.55;
            p.art('g_rwplate', 560, 0, gy, 4);
            var box = p.art('g_gift', 120, 0, gy + 8, 8), bk = box.getScale();
            box.setScale(0); p._giftBox = box;
            box.runAction(cc.sequence(cc.delayTime(D0), cc.scaleTo(0.28, bk).easing(cc.easeBackOut()),
                cc.rotateTo(0.09, 12), cc.rotateTo(0.18, -12), cc.rotateTo(0.18, 12), cc.rotateTo(0.09, 0),
                cc.spawn(cc.scaleTo(0.18, bk * 1.45), cc.fadeOut(0.18)),
                cc.callFunc(function () { p._giftBox = null; MNSound.play('coin'); MNUi.Fx.sparkle(p.box, 0, gy, 70, 8, 9, 0); }), cc.removeSelf()));
            var DB = D0 + 0.28 + 0.54 + 0.12;          // lúc hộp bung (quà bay ra khi hộp còn đang tan)
            var fly = function (spr, tx, d) {
                var k = spr.getScale();
                spr.setPosition(0, gy); spr.setScale(0);
                spr.runAction(cc.sequence(cc.delayTime(DB + d), cc.spawn(cc.scaleTo(0.36, k).easing(cc.easeBackOut()),
                    cc.bezierTo(0.36, [cc.p(tx * 0.3, gy + 110), cc.p(tx * 0.8, gy + 90), cc.p(tx, gy)]))));
            };
            var pop = function (n, d) { var k = n.getScale(); n.setScale(0); n.runAction(cc.sequence(cc.delayTime(DB + d), cc.scaleTo(0.24, k).easing(cc.easeBackOut()))); };
            var shS = p.art('c_sv_shield', 0, -150, gy, 6); shS.setScale(84 / MNArt.sprite('c_sv_shield').getContentSize().height); fly(shS, -150, 0);
            pop(p.add(lab('+' + (g.s || 0), 30 / KE * 2, NAVY), -70, gy, 6), 0.3);
            var blS = p.art('g_bulb', 0, 90, gy, 6); blS.setScale(84 / MNArt.sprite('g_bulb').getContentSize().height); fly(blS, 90, 0.1);
            pop(p.add(lab('+' + (g.h || 0), 30 / KE * 2, NAVY), 170, gy, 6), 0.4);
        }
        var gb = MNPopups._slice3('c_btn_green', 400, 110, 150);
        var claim = function () {
            MNSound.play('coin');
            if (owner._coinSet) owner._coinSet();
            p.closeFx();
        };
        MNPopups._nodeBtn(p, gb, 0, -top + 90, claim);
        // soát 07/12: popup không đóng bằng chạm ngoài (phải thấy quà) nhưng Back Android trước đây KHÔNG làm gì (kẹt) -> Back = NHẬN
        // (quà đã cộng lúc giải, NHẬN chỉ đóng + tiếng xu)
        p.onBack = claim;
        // anh 07/12: chạm ngoài khung = NHẬN (như Back); trong khung để nút
        var rDown = null, rOut = function (x, y) { return Math.abs(x) > 410 || y > top + 60 || y < -top; };
        p.onTouch = function (phase, x, y) {
            if (phase === 'began') { rDown = rOut(x, y); return rDown; }
            if (rDown && phase === 'ended') { rDown = null; if (rOut(x, y)) claim(); return true; }
            return !!rDown;
        };
        var cl = lab(T.evClaim, 28 / KE * 2, IVORY, { outline: C.shadow }); MNArt.fit(cl, 300);
        cl.setPosition(gb.getContentSize().width / 2, gb.getContentSize().height / 2 + 2); gb.addChild(cl, 3);
        MNSound.play('win');
        p.centerVis();          // anh 03/12: tiêu đề Noel trồi trên khung -> canh khối thật giữa vùng an toàn
        p.open();
        return p;
    }

    return { open: open, ensure: ensure, ensurePart: ensurePart, prefetch: prefetch, hasPart: hasPart, _resetFail: function () { failAt = {}; }, sim: sim, hasXmas: hasXmas, PART: PART, SUB: SUB, screen: screen, next: next, boardSkin: boardSkin, reward: reward, LV: LV, GIFT: GIFT, ORN: ORN, KE: KE, reopen: false };
})();
