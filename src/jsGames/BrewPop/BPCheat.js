// FILE: src/jsGames/BrewPop/BPCheat.js
/**
 * Cheat cho anh test (anh 14/11 "Thiếu cheat (chỉ hiện ở bản dev)"): CHỈ gói test com.app.test / com.app.test.portrait —
 * chuỗi gói lấy từ NativeUtils.getPackageNameJS (nướng cứng trong JS như BB_CHEAT_PKGS / AL_CHEAT_PKGS), nên bản app
 * khác dùng chung phần game trên CDN không bao giờ thấy nút.
 *  - Sảnh (tab Home): nút CHEAT dưới thanh trên bên trái -> bảng nút: xu, gem, tim, booster, chọn ngày, tặng lại
 *    booster (popup NEW BOOSTER hiện lại), dụng cụ max / về 1, mở hết map.
 *  - Trong bàn: popup Pause có thêm hàng WIN / LOSE / +BOOST dưới khung.
 * Nút + bảng dựng bằng khung có sẵn (chỉ máy test thấy, không phải GUI cho người chơi).
 */
var BPCheat = (function () {
    var PKGS = ['com.app.test', 'com.app.test.portrait'];
    var COINS = 10000, GEMS = 5000, BOOST = 5;
    // bảng cheat trên khung f_daily (954 x 1380, tâm popup; đo hình khung: mặt gỗ x -389..379, mép dưới ruy băng ở cột nút
    // ~ y 390, gỗ tới y -659, dây leo góc dưới từ x +-363): cx tâm mặt gỗ, col nửa khoảng 2 cột, k cỡ nút (btn_green_s 346 x
    // 147), top đỉnh hàng đầu, bot đáy hàng cuối, info dòng Day / tools
    var PANEL = { cx: -5, col: 192, k: 0.86, top: 360, bot: -548, info: -592 };

    function on() {
        if (typeof BP_CHEAT_FORCE !== 'undefined' && BP_CHEAT_FORCE) return true;      // harness
        var pkg = '';
        try { pkg = (typeof NativeUtils !== 'undefined' && NativeUtils.getPackageNameJS) ? NativeUtils.getPackageNameJS() : ''; } catch (e) {}
        return PKGS.indexOf(pkg) >= 0;
    }

    /** Nút chữ (khung nút xanh / tím thu nhỏ + chữ viền) tại (x, y) trong parent, đăng ký chạm vào zone. */
    function btn(zone, parent, x, y, str, cb, o) {
        o = o || {};
        var b = new cc.Node(), s = BPArt.sprite(o.frame || 'btn_green_s'), k = o.k || 0.6;
        s.setScale(k);
        b.addChild(s, 0);
        var cs = s.getContentSize();
        b._size = cc.size(cs.width * k, cs.height * k);
        b._sp = s;
        var l = BPUi.olabel(str, o.size || 36);
        BPUi.fitW(l, cs.width * k - 34);
        l.setPosition(0, 4 * k);
        b.addChild(l, 2);
        b.setPosition(x, y);
        parent.addChild(b, o.z || 30);
        BPUi.button(zone, b, cb);
        return b;
    }

    function flushAll(host) {
        BPSave.flush();
        if (host && host.refresh) host.refresh();
    }

    function setDay(d) {
        var sid = BPSave.get().shop, r = BPSave.shop(sid), n = (BPLevels[sid] || []).length || 30;
        r.day = Math.max(1, Math.min(n, d));
        r.best = Math.max(r.best || 0, r.day - 1);
        BPSave.flush();
    }

    /** Bảng cheat ở sảnh (popup khung Daily: tiêu đề ruy băng + lưới 2 cột). */
    function lobbyPanel(lobby) {
        var P = BPSave.get(), sid = P.shop, G = PANEL;
        var p = BPUi.popup(lobby, {});
        var f = BPUi.piece('f_daily', 540, 810);
        f.setPosition(0, 0);
        p.add(f, 0);
        var t = BPUi.olabel('CHEAT', 80);
        var tp = BPUiLayout.at.f_daily, tt = BPUiLayout.text.daily_title;
        t.setPosition(tt ? tt.x - 540 : 0, tt ? tt.y - (tp ? tp[1] : 810) : 560);
        p.add(t, 5);
        var info = BPUi.olabel('', 40);
        info.setPosition(G.cx, G.info);
        p.add(info, 5);
        // nút X vẽ sẵn trên khung f_daily (anh 24/11 "nút x popup cheat ko hoạt động"): đặt nút đóng đúng chỗ X như popup Daily
        var fa = BPUiLayout.at.f_daily;
        if (fa && BPUiLayout.at.daily_x) {
            var xb = BPUi.pieceButton('daily_x', fa[0], fa[1]);
            xb._pad = 18;
            p.add(xb, 6);
            BPUi.button(p.zone, xb, function () { p.close(); });
        }
        function sync() {
            var r = BPSave.shop(sid), tl = [], st = BPShops.byId(sid).stations;
            for (var i = 0; i < st.length; i++) tl.push((r.tools && r.tools[st[i].id]) || 1);
            info.setString('Day ' + (r.day || 1) + '   tools ' + tl.join(''));
            BPUi.fitW(info, 760);
        }
        function day(d) { setDay(d); sync(); lobby.tab = null; lobby.show('home'); }
        var rows = [
            ['+' + BPUi.fmt(COINS) + ' COINS', function () { P.coins += COINS; flushAll(lobby); BPSound.play('coin'); }],
            ['+' + BPUi.fmt(GEMS) + ' GEMS', function () { P.gems += GEMS; flushAll(lobby); BPSound.play('gem'); }],
            ['FULL LIVES', function () { BPSave.addLives(BPSave.LIFE_MAX); flushAll(lobby); }],
            ['+' + BOOST + ' BOOSTERS', function () {
                for (var i = 0; i < BPG.BOOST.length; i++) P.boosters[BPG.BOOST[i]] = (P.boosters[BPG.BOOST[i]] || 0) + BOOST;
                flushAll(lobby);
            }],
            ['DAY -1', function () { day((BPSave.shop(sid).day || 1) - 1); }],
            ['DAY +1', function () { day((BPSave.shop(sid).day || 1) + 1); }],
            ['DAY +5', function () { day((BPSave.shop(sid).day || 1) + 5); }],
            // DAY 1 chơi lại cả hướng dẫn ngày 1 (thẻ NPC + tay chỉ, soát trên máy) — giữ thẻ giới thiệu khách / tính năng
            ['DAY 1', function () { if (P.tut) P.tut.first = false; day(1); }],
            ['GIFTS AGAIN', function () { P.boostGift = {}; BPSave.flush(); BPUi.toast(lobby, 'NEW BOOSTER popups reset'); }],
            ['TOOLS MAX', function () {
                var r = BPSave.shop(sid), st = BPShops.byId(sid).stations, T = BPMeta.TOOL_COST[sid] || {};
                r.tools = r.tools || {};
                for (var i = 0; i < st.length; i++) r.tools[st[i].id] = ((T[st[i].id] || []).length || 4) + 1;
                sync(); flushAll(lobby);
            }],
            // mở hết map (anh 17/11): mọi tiệm coi như đã thắng đủ ngày -> Map mở cả 3 tiệm, popup chọn ngày chơi lại được
            // mọi ngày; giữ ngày đang chơi (rec.day) như cũ
            ['UNLOCK MAP', function () {
                for (var i = 0; i < BPMeta.SHOPS.length; i++) {
                    var r = BPSave.shop(BPMeta.SHOPS[i]);
                    r.best = Math.max(r.best || 0, BPMeta.DAYS);
                }
                BPSave.flush();
                p.close();
                lobby.tab = null;
                lobby.show('map');
                BPUi.toast(lobby, 'All map unlocked');
            }]
        ];
        // lưới 2 cột trong mặt gỗ khung f_daily (anh 24/11 "bỏ nút close và chỉnh vị trí các nút cho vào đúng khung"): hàng
        // đầu dưới mép ruy băng, hàng cuối trên dòng Day / tools, chia đều; lẻ nút cuối giữa. Đóng = nút X trên khung / Back
        var nr = Math.ceil(rows.length / 2), bh = 147 * G.k, dy = nr > 1 ? (G.top - G.bot - bh) / (nr - 1) : 0;
        for (var i = 0; i < rows.length; i++) {
            var bx = G.cx + ((i === rows.length - 1 && i % 2 === 0) ? 0 : (i % 2 ? 1 : -1) * G.col);
            btn(p.zone, p.body, bx, G.top - bh / 2 - Math.floor(i / 2) * dy, rows[i][0], rows[i][1], { k: G.k, size: 46 });
        }
        p.onBack = function () { p.close(); };
        sync();
        return p;
    }

    /** Nút CHEAT ở sảnh (dưới thanh trên, bên trái). */
    function lobbyButton(lobby, parent, dy) {
        if (!on()) return null;
        var b = btn(lobby.zone, parent, 100, 1405 + dy, 'CHEAT', function () { lobbyPanel(lobby); },
                    { frame: 'btn_purple_s', k: 0.5, size: 40, z: 6 });
        return b;
    }

    /** Hàng nút WIN / LOSE / +BOOST dưới khung popup Pause trong bàn. */
    function pauseRow(p, board, closeThen) {
        if (!on() || !board || !board.G) return;
        var G = board.G, y = -655;
        btn(p.zone, p.body, -250, y, 'WIN', function () {
            closeThen(function () { if (G.state === 'play') G._win(); });
        }, { k: 0.8, size: 46 });
        btn(p.zone, p.body, 0, y, 'LOSE', function () {
            closeThen(function () { if (G.state === 'play') G._askSaveMe('slots'); });
        }, { frame: 'btn_purple_s', k: 0.8, size: 46 });
        btn(p.zone, p.body, 250, y, '+' + BOOST + ' BOOST', function () {
            var P = BPSave.get();
            for (var i = 0; i < BPG.BOOST.length; i++) P.boosters[BPG.BOOST[i]] = (P.boosters[BPG.BOOST[i]] || 0) + BOOST;
            BPSave.flush();
            if (board._syncBoosters) board._syncBoosters();
            BPSound.play('reward');
        }, { k: 0.8, size: 40 });
    }

    return { on: on, lobbyButton: lobbyButton, panel: lobbyPanel, pauseRow: pauseRow, COINS: COINS, GEMS: GEMS };
})();
