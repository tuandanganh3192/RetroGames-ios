// FILE: src/jsGames/PipoRun/PRView.js
/**
 * PRView — vẽ thế giới của engine mới (PRWorld) mỗi khung: nền xa nhiều lớp thị sai, lưới ô (cả dải đất lót dưới đáy cho
 * dải điều khiển), Pipo, quái, vật thể, mảnh vỡ, điểm bay, nhãn số màn trên ống tắt.
 *
 * Tỉ lệ theo mockup màn chơi đã duyệt (plumber-art/layout/landscape_mock_1.png): ô 16 px = 6,35% chiều cao màn (K = 1,98 ở
 * cao 500), mặt đất (y 208) nằm ở GY = 33,4% chiều cao tính từ đáy; dải đất dưới đó chứa D-pad / B / A. Node `world` phóng
 * K, con đặt theo px engine với y lật: (x, 240 - y). Camera ngang = world.camX, bề ngang nhìn thấy viewW px. Khung chỉ thấy
 * tới y ~60 (dưới HUD) nên khi Pipo lên cao camera nâng dần (camY), về lại khi Pipo xuống thấp.
 *
 * Không tạo node mới trong khung chạy: ô và sprite đều lấy từ pool dựng sẵn, chỉ đổi frame khi khác (rác native mỗi khung
 * từng làm SIGSEGV bất định trong repo này). Tên frame quái lấy từ bảng PRView.EF (đổi art chỉ sửa bảng).
 *
 * Cảm giác chơi (step() sau mỗi khung engine, đọc sự kiện của khung đó): bụi khi chạm đất / bật nhảy / phanh / chạy nhanh,
 * nhún người, nổ sáng khi dẫm / hạ quái + dừng hình vài khung (hitStop, PRPlay nhịn chạy engine), rung khung hình, rung
 * máy ngắn, lấp lánh khi ăn xu / lên đồ + xu HUD nảy.
 */
var PRView = cc.Node.extend({
    ctor: function (world, winW, winH) {
        this._super();
        this.wd = world;
        this.winW = winW;
        this.winH = winH || 500;
        this.K = this.winH * PRView.TILE_H / 16;
        this.GY = Math.round(this.winH * PRView.GROUND_Y);
        this.BAND = this.GY;
        this.HUDN = PRView.HUD_H * this.winH / 500 / this.K;
        this.camTop0 = 208 - (this.winH - this.GY) / this.K;
        this.camY = 0;
        this.viewW = Math.min(PRView.VIEW_MAX, Math.ceil(winW / this.K));
        world.viewW = this.viewW;
        this.tick = 0;
        this._walkP = 0;
        this._lastF = 0;
        this._area = '';
        this._bgName = '';

        this.bgNode = new cc.Node();
        this.addChild(this.bgNode, 0);
        this.world = new cc.Node();
        this.world.setScale(this.K);
        this.world.setPosition(0, this.GY - 32 * this.K);
        this.addChild(this.world, 1);

        this._buildTiles();
        this._pool = [];
        this._labels = [];
        this._fsize = {};
        // Pipo nằm trong khung cắt nửa mặt phẳng: chui / trồi ống thì cắt đúng mặt miệng ống (hình rộng hơn hộp 16 px).
        // Stencil vẽ một lần, mỗi khung chỉ dời / xoay; ngoài lúc chui ống mặt phẳng đẩy ra thật xa = không cắt.
        // Khuôn = 1 texel của atlas Pipo phóng thành nửa mặt phẳng [-B, 0] x [-B, B] (KHÔNG DrawNode): shader DrawNode khai
        // a_position mediump, GPU iPhone thật tính mediump = 16 bit (tối đa ~65504) nên đa giác +-200000 tràn -> khuôn rỗng,
        // Pipo vô hình mà vẫn va chạm (anh 09/12, iPhone 17 Pro Max: "vào bàn chơi là mất", Simulator / Android không bị).
        // Sprite đi shader noMVP, đỉnh tính sẵn trên CPU, độ chính xác cao. ClippingNode alphaThreshold 1 = mọi điểm vẽ đều
        // ghi stencil, màu texel không quan trọng.
        var B = PRView.CLIP_FAR * 2, f0 = PRArt.frame('ps_stand');
        this._stencil = new cc.Node();
        var half = f0 ? new cc.Sprite(f0.getTexture(), cc.rect(Math.floor(f0.getRect().x + f0.getRect().width / 2),
                                                               Math.floor(f0.getRect().y + f0.getRect().height / 2), 1, 1))
                      : new cc.Sprite();
        half.setAnchorPoint(1, 0.5);
        half.setScaleX(B);
        half.setScaleY(2 * B);
        this._stencil.addChild(half);
        this._stencil.setPosition(PRView.CLIP_FAR, 0);
        this._clipK = 0; this._clipP = PRView.CLIP_FAR;
        this.playerClip = new cc.ClippingNode(this._stencil);
        this.playerClip._z = 3;
        this.world.addChild(this.playerClip, 3);
        this.player = PRArt.sprite('ps_stand');
        this.player.setScale(0.25);
        this.playerClip.addChild(this.player);
        this._fxp = [];
        // 160 hạt: mưa hoa giấy cuối lâu đài + pháo hoa cần ~100 hạt cùng lúc (vòng quay: hết chỗ thì hạt cũ nhất bị lấy)
        for (var q = 0; q < 160; q++) {
            var fsp = new cc.Sprite();
            fsp.setVisible(false);
            this.world.addChild(fsp, 4);
            this._fxp.push({ sp: fsp, t: -1, life: 0, per: 4, seq: null, f: -1, x: 0, y: 0, vx: 0, vy: 0, s: 1, bot: false,
                             ax: 0.5, ay: 0.5, fl: false, tint: 0, rot: 0, vr: 0, fade: false, f0: 0, z: 4, g: 0, sw: 0, ph: 0,
                             loop: false });
        }
        this._pipeFx = null; this._party = null;
        this._fxi = 0;
        this._sx = 1; this._sy = 1;
        this._shake = 0;
        this.hitStop = 0;
        this._hsCool = 0;
        this._wasAir = false; this._peakY = 0;
        this._vibAt = -99;
        this.pad = null;
        this.black = new cc.LayerColor(cc.color(0, 0, 0, 255), winW, this.winH);
        this.black.setVisible(false);
        this.addChild(this.black, 10);
    },

    // ------------------------------------------------------------ lưới ô
    _buildTiles: function () {
        var ncol = Math.ceil(this.viewW / 16) + 2, rows = 13 + 10 + PRView.UP_ROWS;
        this.ncol = ncol;
        this.cols = [];
        for (var c = 0; c < ncol; c++) {
            var col = { at: -1, sp: [], cur: [], dk: [], off: [], sy: [] };
            for (var r = 0; r < rows; r++) {
                var sp = new cc.Sprite();
                sp.setScale(0.25 * 1.02);           // phủ chồng 2% che khe hở do phóng không nguyên
                sp.setVisible(false);
                this.world.addChild(sp, 2);
                sp._tz = 2;
                col.sp.push(sp);
                col.cur.push(null);
                col.dk.push(false);
                col.off.push(0);
                col.sy.push(1);
            }
            this.cols.push(col);
        }
    },

    /** Đặt ô thứ i của cột (hàng lưới rr: 0..12 khu, 13.. dải đất lót, < 0 trên nóc khu): lệch dọc off (+ = lên), giãn dọc k. */
    _placeTile: function (col, i, c, rr, off, k) {
        var sp = col.sp[i];
        if (col.off[i] === off && col.sy[i] === k && sp._c === c && sp._rr === rr) return;
        col.off[i] = off; col.sy[i] = k; sp._c = c; sp._rr = rr;
        col.sp[i].setPosition(c * 16 + 8, 200 - rr * 16 + off);
        col.sp[i].setScale(0.25 * 1.02, 0.25 * 1.02 * k);
    },

    /** Lớp vẽ của ô: thân cây / thân nấm z 1 nằm sau tán / mũ nấm (z 2) dù vẽ theo thứ tự cột. */
    _tileZ: function (sp, z) {
        if (sp._tz !== z) { sp._tz = z; sp.setLocalZOrder(z); }
    },

    _setTile: function (col, r, name, dark) {
        var sp = col.sp[r];
        dark = !!(dark && name);
        if (col.dk[r] !== dark) { col.dk[r] = dark; sp.setColor(dark ? PRView.DEEP : PRView.LIT); }
        if (col.cur[r] === name) return;
        col.cur[r] = name;
        if (!name) { sp.setVisible(false); return; }
        var f = PRArt.frame(name);
        if (!f) { sp.setVisible(false); return; }
        sp.setSpriteFrame(f);
        sp.setVisible(true);
    },

    /** Theme v9: khung `t9_<k>_<tên>` nếu có, không thì fb (ô cũ). */
    _sk: function (n, fb) {
        var k = this._skin;
        if (!k) return fb;
        var nm = 't9_' + k + '_' + n, h = this._skHas[nm];
        if (h === undefined) h = this._skHas[nm] = !!cc.spriteFrameCache.getSpriteFrame(nm);
        return h ? nm : fb;
    },
    /** Đất theme v9 (luật manifest v9_themes): hàng top nếu ô trên không phải đất / bot nếu ô dưới trống (lâu đài, hang) /
     *  fill; cột L / R theo ô kề, cả hai bên trống = pil_<hàng>_S. Lâu đài: khối 'X' tính như đất (trần / tường). */
    _skGround: function (c, r, fb) {
        var wd = this.wd, k = this._skin, cas = k.charAt(0) !== 'o', W = wd.W;
        var solid = function (t) { return t === 35 || (cas && t === 88); };
        var up = r <= 0 ? !cas ? 32 : 35 : wd.tile(c, r - 1), dn = r >= 12 ? 35 : wd.tile(c, r + 1);
        var row = !solid(up) ? 'top' : (cas && !solid(dn) ? 'bot' : 'fill');
        var L = c <= 0 || solid(wd.tile(c - 1, r)), R = c >= W - 1 || solid(wd.tile(c + 1, r));
        return this._sk(!L && !R ? 'pil_' + row + '_S' : row + '_' + (!L ? 'L' : !R ? 'R' : 'M'), fb);
    },
    /** Đồ trang trí theme v9 trong ô trống (không va chạm, sau quái): ngoài trời cỏ / đá / hoa trên mặt đất; lâu đài đuốc
     *  trên tường, cột / tượng đứng sàn, xích (c4: chông) treo trần. Trả [tên, lệch lên px engine] hoặc null. */
    _skDeco: function (c, r) {
        var wd = this.wd, k = this._skin, h = ((c * 7919) ^ (c >> 3) * 131) % 97, dn = r < 12 ? wd.tile(c, r + 1) : 0;
        var kind = k.charAt(0), has = function (n) { return !!cc.spriteFrameCache.getSpriteFrame(n); };
        if (kind === 'o' || kind === 'u') {
            if (dn !== 35 || r <= 0 || wd.tile(c, r - 1) !== 32 || h % (kind === 'o' ? 5 : 7) !== 0) return null;
            var n = this._sk('deco' + (kind === 'o' ? 1 + (h % 3) : 1), null);
            return n ? [n, 0] : null;
        }
        if (kind !== 'c') return null;
        var cas = function (t) { return t === 35 || t === 88; };
        // cờ / tượng / bánh răng 1 x 2 ô treo tường: đáy cách sàn 1 ô; bánh răng c7 (tall2) cắt thẳng mép phải -> chỉ
        // đặt sát tường / cột bên phải (ART 13/11)
        if (dn === 32 && r < 11 && cas(wd.tile(c, r + 2)) && h % 11 === 0 && wd.tile(c, r - 1) === 32) {
            var t2 = k === 'c7' && !cas(wd.tile(c + 1, r)) ? '_tall1' : (h % 2 ? '_tall1' : '_tall2');
            if (has('d9_' + k + t2)) return ['d9_' + k + t2, 0];
        }
        if (c % 9 === 4 && r > 0 && cas(wd.tile(c, r - 1)) && r < 7 && has('d9_' + k + '_chain')) return ['d9_' + k + '_chain', 0];
        if (c % 12 === 7 && r >= 3 && r <= 7 && cas(wd.tile(c, r + 3)) && !cas(dn) && wd.tile(c, r + 2) === 32) {
            if (has('d9_' + k + '_torch')) return ['d9_' + k + '_torch', 0];
        }
        return null;
    },

    /** Tên frame cho ô ch ở (c, r). above = ô hàng trên; gd = độ sâu dưới mặt đất của cột. */
    _tileName: function (ch, c, r, above, gd) {
        var th = PRView.themeNo(this.wd.area.theme), tick = this.tick;
        if (this._skin) {
            switch (ch) {
                case 35: return this._skGround(c, r, th === 3 ? 't_ground_castle' : th === 2 ? 't_ground_ug' : PRArt.groundTile(c, gd));
                case 88: /* X */
                    if (above === 124) return 't9_pole_base';
                    return this._skin.charAt(0) === 'c' ? this._skGround(c, r, PRView.SOLID[th]) : this._sk('solid', PRView.SOLID[th]);
                case 66: case 77: case 83: case 86: return this._sk('brick', PRView.BRICK[th]);
                case 69: /* E */ return this._sk('bridge', 't_bbridge');
                case 84: /* T */
                    var sl = this.wd.tile(c - 1, r) === 84, sr = this.wd.tile(c + 1, r) === 84;
                    var cn = this._sk('canopy_' + (!sl ? 'L' : !sr ? 'R' : 'M'), null);
                    if (cn) return cn;
                    break;
                case 73: /* I */
                    var il = this.wd.tile(c - 1, r) === 73, ir = this.wd.tile(c + 1, r) === 73;
                    var tn = this._sk('trunk_' + (above === 73 ? 'body_' : 'joint_') + ['s', 'l', 'r', 'm'][(il ? 2 : 0) + (ir ? 1 : 0)], null);
                    if (tn) return tn;
                    break;
                case 87: /* W */ case 81: /* Q */
                    var wl = this.wd.tile(c - 1, r) === ch, wr = this.wd.tile(c + 1, r) === ch;
                    var wn = this._sk('wall_' + (ch === 87 ? 'top_' : 'fill_') + (!wl ? 'L' : !wr ? 'R' : 'M'), null);
                    if (ch === 81 && wn && ((c * 13 + r * 7) % 11) === 0) wn = this._sk('wall_skull', wn);
                    if (wn) return wn;
                    break;
                case 32:
                    if (th !== 0) { var dd = this._skDeco(c, r); return dd ? dd[0] : null; }
                    break;
            }
        }
        switch (ch) {
            case 35: /* # */
                if (th === 0) return PRView.seaTile(this.wd, c, r, above);
                if (th === 2) return 't_ground_ug';
                if (th === 3) return 't_ground_castle';
                return PRArt.groundTile(c, gd);
            case 88: /* X */ return above === 124 ? 't9_pole_base' : PRView.SOLID[th];      // khối đế dưới chân cột cờ
            case 66: case 77: case 83: case 86: /* B M S V */ return PRView.BRICK[th];
            case 63: case 80: /* ? P */ return PRView.Q[(tick >> 3) & 3];
            case 85: /* U */ return 't_used';
            case 94: /* ^ chông (lâu đài sa mạc c4, giai đoạn 2) */ return 'd9_c4_spikes';
            case 111: /* o */ return PRView.COIN[(tick >> 3) & 3];
            case 91: return 't_pipeTL'; case 93: return 't_pipeTR'; case 40: return 't_pipeL'; case 41: return 't_pipeR';
            case 60: return 't_spEndT'; case 62: return 't_spEndB'; case 45: return 't_spShaftT'; case 95: return 't_spShaftB';
            case 74: return 't_spJointT'; case 106: return 't_spJointB';
            case 61: /* = */
                // cầu gỗ dây thừng (Codex v7_kits): đầu trái / giữa / đầu phải theo ô kề
                var bl = this.wd.tile(c - 1, r) === 61, br = this.wd.tile(c + 1, r) === 61;
                return !bl ? 't2_bridge_L' : !br ? 't2_bridge_R' : 't2_bridge_M';
            case 84: /* T */ case 67: /* C */ case 82: /* R */
                // tán cây / mây đặc / mũ nấm liền mảnh (anh 11/11: platform 1-3 ghép lộ, vệt trắng dưới chân)
                var l = this.wd.tile(c - 1, r) === ch, rr = this.wd.tile(c + 1, r) === ch, k = ch === 84 ? 0 : ch === 67 ? 1 : 2;
                return PRView.LEDGE[k][!l ? 0 : !rr ? 2 : 1];
            case 73: /* I */
                // thân cây to (Codex v6_trunk, anh 12/11): mép trái / giữa / phải / thân hẹp; hàng sát tán có lá rủ
                var tl = this.wd.tile(c - 1, r) === 73, tr = this.wd.tile(c + 1, r) === 73;
                return PRView.TRUNK[above === 73 ? 1 : 0][(tl ? 2 : 0) + (tr ? 1 : 0)];
            case 114: /* r */ return above === 82 ? 't2_shroom_stem_t' : 't2_shroom_stem_b';
            case 90: /* Z */ return above === 90 ? 't2_pillar_b' : 't2_pillar_t';     // trụ đá đỡ cầu
            case 87: /* W */ return 't_castle_top';                                     // tường thành 8-3: răng cưa
            case 81: /* Q */ return 't_castle_wall';
            case 126: /* ~ */ return th === 3 ? 't_lava_top' : th === 0 ? 't_water_line' : 't_water_top';
            case 119: /* w */ return th === 3 ? 't_lava' : th === 0 ? null : 't_water';
            case 124: return 't9_pole'; case 33: return 't9_pole_top';
            case 69: /* E */ return 't_bbridge';
            case 118: /* v */ return 't_valve';
            case 99: /* c */ return 't_chain';
            // pháo tên lửa (Codex v8_cannon): đầu = nòng ngang 2 miệng (tên lửa ra từ ô này, khung rộng 94 chìa 2 bên), cổ, thân
            case 75: /* K */ return 't2_cannon_head';
            case 107: /* k */ return above === 75 ? 't2_cannon_neck' : 't2_cannon_base';
            case 89: /* Y */ return 't_seaplant';
            case 32: /* trống */
                if (th !== 0) return null;
                if (r === 2) return 't_water_line';   // mặt nước màn nước (như bản cũ: ngay dưới HUD; đá treo bắt đầu từ hàng này)
                // san hô / vỏ ốc trên mặt cát đáy biển (gốc đã nằm trong ô mặt cát bên dưới)
                return r < 12 && this.wd.tile(c, r + 1) === 35 && PRView.seaTop(this.wd, c, r + 1, 32) ? 't2_sea_deco_' + PRView.seaCol(this.wd, c, r + 1) : null;
        }
        return null;
    },

    _drawTiles: function (left) {
        var wd = this.wd, first = Math.floor(left / 16), U = PRView.UP_ROWS, NB = 23;
        var sk = wd.area.skin || '';
        if (sk !== this._skin) { this._skin = sk; this._skHas = {}; PRArt.useSkin(sk); }
        for (var i = 0; i < this.ncol; i++) {
            var c = first + i, slot = ((c % this.ncol) + this.ncol) % this.ncol, col = this.cols[slot];
            var moved = col.at !== c;
            col.at = c;
            var above = 0, pnm = null, ch = 0, gd = -1, inW = c >= 0 && c < wd.W, pipeDeep = false, shaft = null, run = -1;
            for (var r = 0; r < 13; r++) {
                ch = inW ? wd.tile(c, r) : 32;
                if (ch === 35) gd = gd < 0 ? 0 : gd + 1; else gd = -1;
                var nm = this._tileName(ch, c, r, above, gd), dark = false;
                this._tileZ(col.sp[U + r], ch === 73 || ch === 114 ? 1 : 2);
                // thân ống đứng chạm đất: cắm xuyên đất (phần dưới mặt đất nhuộm tối) — chỉ ống đủ CẶP trái + phải (khớp ống
                // ngang chữ L không phải thân: trước 12/11 nửa ống tối thò xuống đáy biển 2-2)
                var pair = (ch === 40 && wd.tile(c + 1, r) === 41) || (ch === 41 && wd.tile(c - 1, r) === 40);
                if (pair && wd.tile(c, r + 1) === 35) shaft = nm;
                else if (shaft && ch === 35) { nm = shaft; dark = true; pipeDeep = true; }
                else if (ch !== 40 && ch !== 41) shaft = null;
                this._setTile(col, U + r, nm, dark);
                // cầu gỗ: mặt ván nằm thấp trong ô (hàng 40/64 ảnh) -> vẽ nhích lên để chân đứng ĐÚNG mặt ván (anh 12/11 "lơ
                // lửng trên không"); trụ đá dưới cầu giãn nhẹ lấp khe từ đáy ván xuống tới mặt nước
                var off = ch !== 32 ? wd.bumpOff(c, r) : 0, k = 1;        // lệch dọc toạ độ engine (+ = xuống)
                // đồ trang trí cao hơn ô (cột / tượng lâu đài 1 x 2 ô): neo đáy ô
                if (ch === 32 && nm && this._skin) { var dh = this._size(nm)[1]; if (dh > 16) off -= (dh - 16) / 2; }
                if (ch === 61) off -= PRView.BRIDGE_DY;
                else if (ch === 90 || ch === 73 || ch === 114) {
                    // cả đoạn dọc trụ đá / thân cây / thân nấm giãn đều, đáy giữ nguyên: trụ nối lên đáy ván cầu và cắm xuống
                    // dưới mặt nước (anh 13/11 "cột trụ và mặt nước cách nhau 1 khoảng"); thân cây kéo lên lót SAU tán quá
                    // đáy phần đặc của tán (anh 13/11 "nền xanh và nền nâu vẫn có khoảng cách"; thân vẽ z 1 dưới tán z 2)
                    if (run < 0 || this._zch !== ch) {
                        var r1 = r; while (r1 < 12 && wd.tile(c, r1 + 1) === ch) r1++;
                        var up = 0, dn = 0;
                        if (ch === 90) {
                            if (above === 61) up = PRView.BRIDGE_DY;
                            if (wd.tile(c, r1 + 1) === 126) dn = PRView.PILLAR_SINK;
                        } else if (PRView.LIP_BOT[pnm]) up = 16 - PRView.LIP_BOT[pnm] + (PRView.LIP[pnm] || 0) + PRView.TRUNK_TUCK;
                        else if (above === 82) up = PRView.TRUNK_TUCK;
                        run = r; this._zch = ch; this._zup = up; this._zh = 16 + (up + dn) / (r1 - r + 1);
                    }
                    if (this._zh !== 16) {
                        var top0 = 32 + 16 * run - this._zup;
                        off = (top0 + this._zh * (r - run + 0.5)) - (40 + 16 * r); k = this._zh / 16;
                    }
                } else run = -1;
                var lip = nm && PRView.LIP[nm];
                if (lip) {
                    if (ch === 35 || ch === 88) { off -= lip / 2; k = (16 + lip) / 16; }    // ô đất: ô fill ngay dưới, giữ đáy
                    else off -= lip;
                }
                this._placeTile(col, U + r, c, r, -off, k);
                above = ch; pnm = nm;
            }
            // trên nóc khu (camera nâng lúc Pipo lên cao / bơi sát mặt nước): thân ống / tường / trần ở hàng 0 kéo tiếp lên
            // (anh 12/11 "ống cạnh dẫn lên cao bị cắt lơ lửng giữa nước")
            var top = inW ? wd.tile(c, 0) : 32, upName = null, thn = PRView.themeNo(wd.area.theme);
            if (top === 40 || top === 41 || top === 35 || top === 88 || top === 81 || (top === 66 && thn === 2))
                upName = top === 35 && thn === 0 ? 't2_sea_mid_' + PRView.seaCol(wd, c, 0) : this._tileName(top, c, 0, top, 9);
            for (var u = 0; u < U; u++) {
                this._setTile(col, u, upName, false);
                if (moved || col.sp[u]._rr === undefined) this._placeTile(col, u, c, -(U - u), 0, 1);
            }
            // dải đất dưới đáy (dưới hàng 12) nối tiếp cột; thân cây / thân nấm / trụ chạm đáy khu chạy tiếp xuống khuất mép
            // màn (anh 13/11 "đáy nền nâu nhìn như vết cắt vuông")
            var last = inW ? wd.tile(c, 12) : 32, th = thn, stem = last === 73 || last === 114 || last === 90;
            for (var b = 13; b < NB; b++) {
                var un = null;
                this._tileZ(col.sp[U + b], last === 73 || last === 114 ? 1 : 2);
                if (stem) un = this._tileName(last, c, 12, last, -1);
                else if (pipeDeep && shaft) un = shaft;
                else if (last === 35 && this._skin) un = this._skGround(c, 12, th === 3 ? 't_ground_castle' : th === 2 ? 't_ground_ug' : PRArt.groundTile(c, gd + (b - 12)));
                else if (last === 35) un = th === 0 ? 't2_sea_mid_' + PRView.seaCol(wd, c, 12) : th === 2 ? 't_ground_ug' : th === 3 ? 't_ground_castle' : PRArt.groundTile(c, gd + (b - 12));
                else if (last === 119 || last === 126) un = th === 3 ? 't_lava' : th === 0 ? null : 't_water';
                this._setTile(col, U + b, un, pipeDeep && !!shaft);
                if (moved) this._placeTile(col, U + b, c, b, 0, 1);
            }
        }
    },

    _drawBackdrop: function (left) {
        var th = this.wd.area.theme, name = th === 'cave' ? 'cave' : th, skin = this.wd.area.skin;
        if (skin) name = 'v9:' + skin;
        if (name !== this._bgName) {
            this._bgName = name;
            this.bgNode.removeAllChildren(true);
            this._bgs = [];
            var specs = skin ? [[PRArt.skinBg(skin), 0, 0.25, 0, 0]] : PRArt.LAYERS[name] || [[name, 0, 0.25, 0, 0]];
            this._hills = !skin && !!PRArt.LAYERS[name];
            var s = this._hills ? this.winH / 1024 : this.winH / 512;
            if (skin) {
                var t0 = new cc.Sprite(specs[0][0]), th0 = t0.getContentSize().height;
                if (th0 > 0) s = this.winH / th0;
            }
            if (this._hills) {
                var sky = PRView.SKY[name];
                this.bgNode.addChild(new cc.LayerColor(cc.color(sky[0], sky[1], sky[2], 255), this.winW, this.winH), -1);
            }
            for (var l = 0; l < specs.length; l++) {
                var tex = skin ? specs[l][0] : PRArt.bg(specs[l][0]), first = new cc.Sprite(tex), w = first.getContentSize().width * s;
                var lay = { fx: specs[l][2], fy: specs[l][3], drift: specs[l][4], w: w, sp: [],
                            y0: this._hills ? this.GY - (specs[l][1] - PRArt.MOCK_GY) * s : 0 };
                var n = Math.ceil(this.winW / w) + 1;
                for (var i = 0; i < n; i++) {
                    var sp = i ? new cc.Sprite(tex) : first;
                    sp.setAnchorPoint(0, 0);
                    sp.setScale(s);
                    // c1 lâu đài xám: tường nền gần độ sáng gạch sân chơi -> tối bớt cho sân nổi (ART 13/11)
                    if (skin && PRView.BG_TINT[skin]) sp.setColor(PRView.BG_TINT[skin]);
                    this.bgNode.addChild(sp, l);
                    lay.sp.push(sp);
                }
                this._bgs.push(lay);
            }
        }
        for (var k = 0; k < this._bgs.length; k++) {
            var L = this._bgs[k];
            var off = -(((left * L.fx + this.tick * L.drift) * this.K) % L.w);
            var y = Math.floor(L.y0 - this.camY * this.K * L.fy);
            for (var j = 0; j < L.sp.length; j++) L.sp[j].setPosition(Math.floor(off + j * L.w), y);
        }
    },

    // ------------------------------------------------------------ cắt Pipo theo miệng ống
    _clip: function (k, p) {
        p = k ? p : PRView.CLIP_FAR;
        if (k === this._clipK && p === this._clipP) return;
        this._clipK = k; this._clipP = p;
        // xoay 90 độ (chiều kim đồng hồ): nửa trái x < 0 của stencil thành nửa trên y > 0
        this._stencil.setRotation(k === 2 ? 90 : 0);
        if (k === 2) this._stencil.setPosition(0, p); else this._stencil.setPosition(p, 0);
    },

    _size: function (name) {
        var s = this._fsize[name];
        if (!s) {
            var f = PRArt.frame(name), o = f ? f.getOriginalSize() : { width: 0, height: 0 };
            s = this._fsize[name] = [o.width / 4, o.height / 4];
        }
        return s;
    },

    _spr: function () {
        var sp = this._pool[this._used];
        if (!sp) {
            sp = new cc.Sprite();
            sp._f = null; sp._z = 3; sp._c = 0; sp._r = 0;
            this.world.addChild(sp, 3);
            this._pool.push(sp);
        }
        this._used++;
        return sp;
    },

    /** Vẽ frame `name` có tâm ở (cx, cy) toạ độ engine. fx / fy lật, z (1 sau ô, 3 trước, 4 hiệu ứng), sx / sy, rot, tint. */
    _put: function (name, cx, cy, fx, fy, z, sx, sy, rot, tint) {
        var f = PRArt.frame(name);
        if (!f) return null;
        var sp = this._spr();
        if (sp._f !== name) { sp.setSpriteFrame(f); sp._f = name; }
        sp.setPosition(cx, 240 - cy);
        sp.setScale((fx ? -0.25 : 0.25) * (sx || 1), (fy ? -0.25 : 0.25) * (sy || 1));
        z = z || 3;
        if (sp._z !== z) { sp.setLocalZOrder(z); sp._z = z; }
        rot = rot || 0;
        if (sp._r !== rot) { sp.setRotation(rot); sp._r = rot; }
        tint = tint || 0;
        if (sp._c !== tint) {
            sp._c = tint;
            sp.setColor(tint ? cc.color((tint >> 16) & 255, (tint >> 8) & 255, tint & 255) : cc.color(255, 255, 255));
        }
        sp.setVisible(true);
        return sp;
    },

    /** Vẽ frame đặt đáy giữa ở (cx, bottom). */
    _putB: function (name, cx, bottom, fx, fy, z, tint) {
        var h = this._size(name)[1];
        return this._put(name, cx, bottom - h / 2, fx, fy, z, 1, 1, 0, tint);
    },

    _label: function (i, text, x, y) {
        var l = this._labels[i];
        if (!l) {
            l = PRArt.label('', 16, { shadow: true });
            l.setScale(l.getScale() * 0.5);
            this.world.addChild(l, 6);
            this._labels.push(l);
            l._t = '';
        }
        if (l._t !== text) { l.setString(text); l._t = text; }
        l.setPosition(x, 240 - y);
        l.setVisible(true);
    },

    // ------------------------------------------------------------ Pipo
    _drawPlayer: function () {
        var wd = this.wd, p = wd.p, sp = this.player;
        if (p.anim === 'none' || (p.hurt > 0 && (this.tick & 2))) { sp.setVisible(false); return; }
        // chìm hồ dung nham / nước: Pipo nằm SAU ô (mặt hồ che dần), còn lại trước ô
        var pz = p.sink ? 1 : 3;
        if (this.playerClip._z !== pz) { this.playerClip._z = pz; this.playerClip.setLocalZOrder(pz); }
        var pre = p.size === 0 ? 'ps_' : p.fire ? 'pf_' : 'pb_', name;
        // biến hình: nháy giữa hai dạng
        if (wd.mode === 'grow') pre = ((wd.modeT >> 2) & 1) ? (p.size ? (p.fire ? 'pf_' : 'pb_') : 'ps_') : (p.size ? 'ps_' : 'pb_');
        var nf = Math.min(3, wd.frames - this._lastF);
        this._lastF = wd.frames;
        switch (p.anim) {
            case 'walk':
                var small = pre === 'ps_', v = Math.max(p.walkV, 0.5);
                var sd = (small ? PRView.STRIDE_S : PRView.STRIDE_B) * (1 + Math.min(0.3, Math.max(0, (v - 1.5) * 0.3)));
                this._walkP += v * nf / sd;
                if (this._walkP >= 8) this._walkP -= 8;
                name = PRView.WALK[pre][Math.floor(this._walkP) & 7];
                break;
            case 'jump': name = pre + 'jump'; break;
            case 'skid': name = pre + 'skid'; break;
            case 'crouch': name = pre === 'ps_' ? 'ps_stand' : pre + 'crouch'; break;
            case 'swim': name = pre + 'swim' + (1 + ((wd.frames >> 3) % 3)); break;
            case 'climb': name = pre + 'climb' + (1 + ((Math.floor(p.y / 6)) & 1)); break;
            case 'pole': name = pre + 'pole'; break;
            case 'dead': name = 'ps_dead'; break;
            default: name = pre + 'stand';
        }
        // tư thế ném theo khung engine chọn điểm ra đạn (PRFeel.HAND): đất (đứng / chạy), trên không, bơi
        if (p.shotT > 0 && p.fire && p.anim !== 'pole' && p.anim !== 'climb' && p.anim !== 'dead') {
            var tp = p.throwPose, tn = null;
            if (tp === 'swim') tn = 'pf_swim_throw' + (p.shotT > PRFeel.THROW_T / 2 ? 1 : 2);
            else if (tp === 'air') tn = 'pf_throw_air';
            else if (tp === 'throw') tn = p.anim === 'walk' ? 'pf_throw_run' + (1 + ((Math.floor(this._walkP) >> 1) & 1)) : 'pf_throw';
            if (tn && PRArt.frame(tn)) name = tn;
        }
        var f = PRArt.frame(name);
        if (f && sp._f !== name) { sp.setSpriteFrame(f); sp._f = name; }
        var px = p.x + 8, py = p.y;
        // cắt theo miệng ống lúc chui / trồi
        var clip = 0, plane = 0;
        if (wd.mode === 'pipe' && wd._pipe) {
            if (wd._pipe.dir === 'down') { clip = 2; plane = 240 - (PRWorld.TOP + wd._pipe.r * 16); }
            else { clip = 1; plane = wd._pipe.c * 16; }
        } else if (wd.mode === 'emerge') { clip = 2; plane = 240 - wd._emergeY; }
        this._clip(clip, plane);
        // Pipo nhỏ phóng to SMALL_K (anh 12/11 "pipo bé tí khi đứng với công chúa"); hộp va chạm giữ 16 px (lọt khe 1 ô)
        var kk = pre === 'ps_' || name === 'ps_dead' ? PRView.SMALL_K : 1;
        var sz = this._size(name), h = sz[1] * kk, sy = this._sy;
        if (p.anim === 'pole' && wd._poleC !== undefined) {
            // ôm cột: trục hai nắm tay (PRView.POLE_X, ảnh px) trùng tâm cột thật; bên phải cột thì lật
            var pxk = PRView.POLE_X[name], pc = wd._poleC * 16 + PRView.POLE_CX;
            if (pxk !== undefined) px = pc - (p.dir < 0 ? -1 : 1) * (pxk / 4 - sz[0] / 2) * kk;
        }
        sp.setPosition(px, 240 - (py - h * sy / 2));
        sp.setScale((p.dir < 0 ? -0.25 : 0.25) * this._sx * kk, 0.25 * sy * kk);
        var star = p.star > 0 ? PRView.STAR_TINT[(this.tick >> 2) & 3] : 0;
        if (!star && p.hurt > PRFeel.HURT_FRAMES - 14) star = 0xff6060;        // vừa trúng đòn: nháy đỏ
        if (sp._c !== star) { sp._c = star; sp.setColor(star ? cc.color((star >> 16) & 255, (star >> 8) & 255, star & 255) : cc.color(255, 255, 255)); }
        sp.setVisible(true);
    },

    // ------------------------------------------------------------ quái + vật thể
    _drawObjects: function (left) {
        var wd = this.wd, ents = wd.ents, i, tick = this.tick, nlab = 0;
        this._used = 0;
        this._drawPlayer();
        for (i = 0; i < ents.length; i++) {
            var e = ents[i];
            if (!e.on || e.sleep) continue;
            if (e.x > left + this.viewW + 48 || e.x + e.w < left - 48) { if (e.k !== 'castle') continue; }
            var D = PRView.EF[e.k];
            if (D) D.call(this, e, tick);
        }
        // hạt engine
        var fx = wd.fx;
        for (i = 0; i < fx.length; i++) {
            var o = fx[i];
            if (!o.on) continue;
            switch (o.k) {
                case 'chunk': this._put('chunk', o.x, o.y, false, false, 4, 1, 1, ((tick >> 2) & 3) * 90); break;
                case 'coinpop': this._put(PRView.COINS[(tick >> 2) & 3], o.x + 8, o.y + 8, false, false, 4); break;
                case 'splash':
                    // quả lửa nổ (v9_fire): 5 khung x 3, tâm = chỗ chạm
                    this._put(PRView.BOOM[Math.min(4, (o.t / 3) | 0)], o.x, o.y, false, false, 4, 0.62, 0.62);
                    break;
            }
        }
        var labs = wd.labels;
        for (i = 0; i < labs.length; i++) if (labs[i].on) this._label(nlab++, labs[i].text, labs[i].x, labs[i].y);
        if (wd.poleLab.on) this._label(nlab++, wd.poleLab.text, wd.poleLab.x, wd.poleLab.y);   // điểm cột cờ bay dọc cột
        // nhãn số màn trên ống tắt (anh 11/11: nhiều ống sang map khác thì hiện map bao nhiêu)
        var al = wd.area.labels;
        if (al) for (i = 0; i < al.length; i++) this._label(nlab++, al[i][2], al[i][0] * 16, PRWorld.TOP + al[i][1] * 16 + 8);
        for (i = this._used; i < this._pool.length; i++) if (this._pool[i].isVisible()) this._pool[i].setVisible(false);
        for (i = nlab; i < this._labels.length; i++) this._labels[i].setVisible(false);
    },

    // ------------------------------------------------------------ camera dọc
    _camera: function () {
        var wd = this.wd, p = wd.p;
        if (wd.areaName !== this._area) { this._area = wd.areaName; this.camY = 0; }
        var target = 0;
        if (!p.dead) {
            var top = p.y - (p.size ? 32 : 16);
            target = (this.camTop0 + this.HUDN + PRView.CAM_MARGIN) - top;
        }
        target = Math.max(0, Math.min(PRView.CAM_MAX, target));
        var d = target - this.camY;
        this.camY += d > 0 ? Math.min(d, 4) : Math.max(d, -2);
    },

    // ------------------------------------------------------------ mỗi khung
    render: function (blank) {
        this.tick++;
        var off = !!blank;
        this.black.setVisible(off);
        if (off) return;
        var left = this.wd.camX;
        this._camera();
        var shx = 0, shy = 0;
        if (this._shake > 0.25) {
            shx = Math.sin(this.tick * 2.3) * this._shake;
            shy = Math.cos(this.tick * 3.1) * this._shake;
            this._shake *= 0.82;
        } else this._shake = 0;
        this.world.setPosition((shx - left) * this.K, this.GY - 32 * this.K - (this.camY - shy) * this.K);
        this._drawBackdrop(left);
        this._drawTiles(left);
        this._drawObjects(left);
        this._drawFx();
    },

    // ------------------------------------------------------------ cảm giác chơi
    /** Sau mỗi khung engine: đọc sự kiện của khung đó. */
    step: function () {
        var wd = this.wd, p = wd.p, i, q;
        for (i = 0; i < this._fxp.length; i++) {
            q = this._fxp[i];
            if (q.t < 0) continue;
            q.x += q.vx; q.y += q.vy; q.vy += q.g;
            if (++q.t >= q.life) q.t = -1;
        }
        if (this._sx !== 1 || this._sy !== 1) {
            this._sx += (1 - this._sx) * 0.22; this._sy += (1 - this._sy) * 0.22;
            if (Math.abs(this._sx - 1) < 0.01 && Math.abs(this._sy - 1) < 0.01) { this._sx = 1; this._sy = 1; }
        }
        if (this._hsCool > 0) this._hsCool--;
        var px = p.x + 8, py = p.y, big = p.size > 0;
        for (i = 0; i < wd.evN; i++) {
            switch (wd.ev[i]) {
                case 'die':
                    this._vib(0.14);
                    if (!p.pit) { this.shake(3); this._fx9(PRView.HURT9, px, py - 8, 0.5, 2); }
                    break;
                case 'pole':                                                        // chạm cột: loé + sao toả ở tay
                    this._fx9(PRView.POLE9, wd._poleC * 16 + PRView.POLE_CX, py - (big ? 24 : 12), 0.42, 3);
                    this._stars(wd._poleC * 16 + PRView.POLE_CX, py - (big ? 24 : 12), 6);
                    break;
                case 'splash':                                                      // rơi vào hồ: nước bắn (dung nham nhuộm cam)
                    this._fx9b(PRView.SPLASH9, wd.hitX, wd.hitY + 2, 0.5, 3, PRView.themeNo(wd.area.theme) === 3 ? 0xff8a3a : 0);
                    break;
                case 'bosssplash':
                    this._fx9b(PRView.SPLASH9, wd.hitX, wd.hitY + 2, 0.9, 4, 0xff8a3a);
                    this._fx9(PRView.POOF9, wd.hitX, wd.hitY - 10, 0.7, 4);
                    this.shake(3); this._vib(0.06);
                    break;
                case 'burn': this._fx9(PRView.BURN9, wd.hitX, wd.hitY, 0.55, 3); break;
                case 'bosshit': this._fx9(PRView.BURN9, wd.hitX !== undefined ? wd.hitX : px, wd.hitY !== undefined ? wd.hitY : py, 0.5, 2); break;
                case 'bossdie': this._fx9(PRView.POOF9, wd.hitX, wd.hitY, 0.7, 4); this.shake(3); break;
                case 'bossfire':
                    var bs = wd._findEnt('boss');
                    // loé ở mép môi (khung boss_fire), cùng chỗ quả lửa ra
                    if (bs) this._fx9a(PRView.MOUTH9, bs.x + (bs.dir > 0 ? 32 : 0), bs.y - PRFeel.BOSS_MOUTH_Y, 0.3, 3, bs.dir > 0 ? 0 : 1, 0.5, bs.dir > 0);
                    break;
                case 'jump': case 'jumpbig':
                    this._sx = 0.86; this._sy = 1.16;
                    this._puff(PRView.DUST, px, py, 0, -0.1, 0.55, 3, true);
                    break;
                case 'stomp':
                    // dẫm (v9_fx): loé + sao ở chân, vòng sóng dẹt + bụi hai bên mặt đất; dừng hình 3 khung, nhún người
                    if (PRArt.frame('fx9_stomp_1')) {
                        this._fx9(PRView.STOMP9B, px, py, 0.55, 3);
                        this._fx9b(PRView.RING9, px, py + 12, 0.45, 3, 0);
                        this._fx9b(PRView.DUST9, px, py + 12, 0.5, 3, 0);
                    } else this._puff(PRView.HIT, px, py - 2, 0, 0, 0.8, 3, false);
                    this._sx = 0.82; this._sy = 1.18;
                    this._hit(4, 1.4, 0.02);
                    break;
                case 'kick':
                    if (wd.hitX !== undefined) this._puff(PRView.HIT, wd.hitX, wd.hitY, 0, 0, 0.75, 3, false);
                    this._stars(wd.hitX !== undefined ? wd.hitX : px, wd.hitY !== undefined ? wd.hitY : py, 3);
                    this._hit(2, 1, 0.015);
                    break;
                case 'bump': this.shake(1); this._vib(0.012); break;
                case 'break': this.shake(2.5); this._vib(0.025); break;
                case 'bossfall': this.shake(3.5); break;
                case 'coin':
                    this._puff(PRView.TWK, px, py - (big ? 34 : 18), 0, -0.2, 1, 3, false);
                    if (this.pad) this.pad.pulseCoin();
                    break;
                case 'grow': case '1up': case 'star':
                    var hy = py - (big ? 16 : 8);
                    this._puff(PRView.TWK, px - 12, hy - 8, -0.2, -0.3, 1, 4, false);
                    this._puff(PRView.TWK, px + 12, hy - 14, 0.2, -0.3, 0.8, 4, false);
                    this._puff(PRView.TWK, px, hy - 24, 0, -0.35, 0.9, 4, false);
                    this._vib(0.03);
                    break;
                case 'shrink':                                                      // trúng đòn: tia đỏ ở chỗ va, dừng hình, rung
                    this._fx9(PRView.HURT9, wd.hitX, wd.hitY, 0.62, 3);
                    this._stars(wd.hitX, wd.hitY, 4);
                    this._hit(4, 2.5, 0.05);
                    break;
                // hiệu ứng qua màn (anh 13/11 "kết thúc 1 màn nên có hiệu ứng, tùy từng map"): vào lâu đài = pháo hoa,
                // chui ống cuối màn hầm / nước ("đi từ dưới đất lên") = vệt sáng chạy lên ống đứng + xu phun ở đỉnh,
                // cứu người sau boss = mưa hoa giấy suốt lời cảm ơn
                case 'fwlaunch': this._rocket(wd.fwX0, wd.fwY0, wd.fwX, wd.fwY); break;
                case 'firework': this._burst(wd.fwX, wd.fwY, wd.fwK); break;
                case 'pipeclear': this._pipeFx = { x: wd.pcX, y: wd.pcY, t: 0, sea: PRView.themeNo(wd.area.theme) === 0 }; break;
                case 'rescue': this._party = { x: wd.hitX, y: wd.hitY, t: 0 }; break;
                case 'area': this.clearFx(); break;
                case 'shoot':                                                       // loé ở NẮM TAY lúc ném (mép trái loé = tay)
                    if (PRArt.frame('fire9_muzzle_1')) this._fx9a(PRView.MUZZLE9, wd.handX, wd.handY, 0.3, 2, 0, 0.5, p.dir < 0);
                    else this._puff(PRView.TWK, wd.handX, wd.handY, p.dir * 0.3, -0.1, 0.55, 2, false);
                    break;
            }
        }
        // ăn sao: lấp lánh rơi theo người mỗi 4 khung (lúc đứng yên thưa hơn)
        if (p.star > 0 && !p.dead && (wd.frames % (Math.abs(p.vx) > 0.5 ? 4 : 10)) === 0)
            this._puff(PRView.TWK, px + (Math.random() * 12 - 6), py - (big ? 16 : 8) + (Math.random() * 12 - 6), 0, -0.25, 0.45, 2, false);
        // vệt: tia lửa sau đuôi đạn lửa, bụi sau mai trượt, khói sau tên lửa, bọt nước khi bơi
        for (i = 0; i < wd.ents.length; i++) {
            q = wd.ents[i];
            if (!q.on || q.sleep) continue;
            var sd = q.vx < 0 ? -1 : 1;
            if (q.k === 'shot' && (wd.frames % 3) === 0) this._puff(PRView.TWK, q.x + 4 - sd * 7, q.y - 4, -sd * 0.25, -0.1, 0.4, 2, false);
            else if ((q.k === 'tortoise' || q.k === 'beetle') && q.st === 2 && q.live && (wd.frames % 7) === 0 && PRArt.frame('fx9_slide_1'))
                this._fx9a(PRView.SLIDE9, q.x + 8 - q.dir * 4, q.y + 1, 0.55, 3, 1, 0, q.dir < 0);
            else if (q.k === 'rocket' && q.live && (wd.frames % 6) === 0 && PRArt.frame('sk9_smoke_1'))
                this._fx9(PRView.SMOKE9, q.x + 11 - q.dir * 13, q.y - 8, 0.75, 5, -q.dir * 0.15, -0.12);
        }
        if (this._pipeFx) this._pipeFxStep(this._pipeFx);
        if (this._party) this._partyStep(this._party);
        if (p.swim && !p.dead && (wd.frames % 37) === 0 && PRArt.frame('fx9_bubble_s'))
            this._fx9([wd.frames & 64 ? 'fx9_bubble_s' : 'fx9_bubble_m'], px + p.dir * 6, py - (big ? 28 : 14), 0.3, 40, 0.05, -0.45);
        if (wd.mode !== 'play') { this._wasAir = false; return; }
        // chạm đất: nhún + bụi hai bên theo độ cao rơi
        var air = !p.ground && !p.swim && !p.climb;
        if (air) {
            if (!this._wasAir || py < this._peakY) this._peakY = py;
        } else if (this._wasAir) {
            var drop = py - this._peakY, k = Math.min(1, drop / 64);
            if (drop > 10) {
                this._sx = 1 + 0.16 * k; this._sy = 1 - 0.2 * k;
                this._puff(PRView.DUST, px - 6, py, -0.35, 0, 0.5 + 0.35 * k, 4, true);
                this._puff(PRView.DUST, px + 6, py, 0.35, 0, 0.5 + 0.35 * k, 4, true);
            }
            if (drop > 80) this.shake(1.2);
        }
        this._wasAir = air;
        // phanh / chạy nhanh: bụi sau gót
        if (p.ground && !p.swim) {
            var spd = p.vx, fc = wd.frames;
            if (p.skid && (fc & 3) === 0) this._puff(PRView.DUST, px + (spd > 0 ? 6 : -6), py, spd > 0 ? 0.4 : -0.4, -0.05, 0.5, 3, true);
            else if (Math.abs(spd) >= 32 && (fc & 7) === 0) this._puff(PRView.DUST, px + (spd > 0 ? -7 : 7), py, spd > 0 ? -0.3 : 0.3, -0.08, 0.45, 3, true);
        }
    },

    /** Dừng hình n khung (cách nhau >= 12 khung kẻo chuỗi mai hạ liền 5 con thành giật cục) + rung + rung máy. */
    _hit: function (n, amp, vib) {
        if (!this._hsCool) { this.hitStop = n; this._hsCool = 12; }
        this.shake(amp);
        this._vib(vib);
    },

    shake: function (amp) { if (amp > this._shake) this._shake = amp; },

    _vib: function (sec) {
        var f = this.wd.frames;
        if (f - this._vibAt < 6) return;
        this._vibAt = f;
        if (PRSave.get().vib === false) return;
        try { if (cc.Device && cc.Device.vibrate) cc.Device.vibrate(sec); } catch (e) { }
    },

    _puff: function (seq, x, y, vx, vy, sc, per, bot) {
        return this._fxa(seq, x, y, vx, vy, sc, per, 0.5, bot ? 0 : 0.5, false, 0);
    },
    /** Hạt FX đủ tham số: neo (ax, ay), lật ngang fl, nhuộm tint (0xRRGGBB, 0 = không). Trả bản ghi để chỉnh thêm. */
    _fxa: function (seq, x, y, vx, vy, sc, per, ax, ay, fl, tint) {
        var p = this._fxp[this._fxi];
        this._fxi = (this._fxi + 1) % this._fxp.length;
        p.seq = seq; p.per = per; p.life = seq.length * per; p.t = 0; p.f = -1;
        p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.s = sc; p.rot = 0; p.vr = 0; p.fade = false; p.f0 = 0;
        p.g = 0; p.sw = 0; p.ph = 0; p.loop = false;
        p.bot = ay === 0;
        if (p.ax !== ax || p.ay !== ay) { p.ax = ax; p.ay = ay; p.sp.setAnchorPoint(ax, ay); }
        p.fl = !!fl;
        if (p.tint !== tint) {
            p.tint = tint;
            p.sp.setColor(tint ? cc.color((tint >> 16) & 255, (tint >> 8) & 255, tint & 255) : cc.color(255, 255, 255));
        }
        return p;
    },
    /** FX v9 neo giữa (thiếu khung thì bỏ qua). */
    _fx9: function (seq, x, y, sc, per, vx, vy) {
        if (x === undefined || !PRArt.frame(seq[0])) return null;
        return this._fxa(seq, x, y, vx || 0, vy || 0, sc, per, 0.5, 0.5, false, 0);
    },
    /** FX v9 neo đáy giữa (nước bắn / vòng sóng / bụi mặt đất), y = mặt đất. */
    _fx9b: function (seq, x, y, sc, per, tint) {
        if (x === undefined || !PRArt.frame(seq[0])) return null;
        return this._fxa(seq, x, y, 0, 0, sc, per, 0.5, 0, false, tint);
    },
    /** FX v9 neo tuỳ ý (loé tay / miệng boss: mép trái = điểm neo, lật theo hướng). */
    _fx9a: function (seq, x, y, sc, per, ax, ay, fl) {
        if (x === undefined || !PRArt.frame(seq[0])) return null;
        return this._fxa(seq, x, y, 0, 0, sc, per, ax, ay, fl, 0);
    },
    /** Sao vàng toả ra (fx9_star_*), xoay + mờ dần. */
    _stars: function (x, y, n) {
        if (x === undefined || !PRArt.frame('fx9_star_m')) return;
        for (var i = 0; i < n; i++) {
            var a = (i / n) * Math.PI * 2 + this.tick * 0.7, v = 1.1 + (i % 3) * 0.35;
            var q = this._fxa([PRView.STAR9[i % 3]], x, y, Math.cos(a) * v, Math.sin(a) * v - 0.6, 1, 26, 0.5, 0.5, false, 0);
            q.vr = (i & 1 ? 1 : -1) * 9; q.fade = true;
        }
    },

    /** Còn hiệu ứng qua màn đang chạy (bộ phát hoặc hạt còn sống)? PRPlay chờ hết mới sang màn. */
    fxBusy: function () {
        if (this._pipeFx || this._party) return true;
        for (var i = 0; i < this._fxp.length; i++) if (this._fxp[i].t >= 0) return true;
        return false;
    },
    /** Sang khu / màn mới: dừng bộ phát, tắt mọi hạt (hoa giấy màn trước không rơi sang màn sau). */
    clearFx: function () {
        this._pipeFx = null; this._party = null;
        for (var i = 0; i < this._fxp.length; i++) this._fxp[i].t = -1;
    },
    /** Tên lửa pháo hoa bay từ (x0, y0) tới chỗ nổ (x1, y1) trong FW_RISE khung, nghiêng theo đường bay. */
    _rocket: function (x0, y0, x1, y1) {
        if (x0 === undefined || !PRArt.frame('fw9_rocket_1')) return;
        var n = PRFeel.FW_RISE, vx = (x1 - x0) / n, vy = (y1 - y0) / n;
        var q = this._fxa(PRView.ROCKET9, x0, y0, vx, vy, 1.3, 3, 0.5, 0.5, false, 0);
        q.loop = true; q.life = n; q.rot = Math.atan2(vx, -vy) * 57.3;
    },
    /** Nổ pháo hoa màu k (0 nóng / 1 lạnh / 2 xanh lá): 5 khung chính + kim tuyến cùng màu toả ra rồi rơi, mờ dần. */
    _burst: function (x, y, k) {
        if (x === undefined || !PRArt.frame('fw9_warm_1')) return;
        var q = this._fxa(PRView.FW9[k % 3], x, y, 0, 0.04, 1.2, 6, 0.5, 0.5, false, 0);
        q.fade = true; q.f0 = 0.6;
        for (var i = 0; i < 10; i++) {
            var a = (i / 10) * Math.PI * 2 + Math.random() * 0.4, v = 0.9 + Math.random() * 0.6;
            var g = this._fxa(PRView.TWK, x, y, Math.cos(a) * v, Math.sin(a) * v, 0.7, 12, 0.5, 0.5, false, PRView.FW_TINT[k % 3]);
            g.loop = true; g.life = 54; g.g = 0.035; g.fade = true; g.f0 = 0.35;
        }
        this.shake(0.8);
    },
    /** Ống cuối màn: vệt sáng (dưới nước: chuỗi bọt) lao dọc ống đứng lên khỏi mép trên màn -> loé ở mép trên rồi mưa xu
     *  + sao (bọt) rơi xuống quanh ống như Pipo vừa phá lên mặt đất. Mép trên nhìn thấy ~ y 72 (màn bắt đầu ~52, HUD che). */
    _pipeFxStep: function (o) {
        var t = o.t++, top = 52, T0 = 8, T1 = 38, v = (o.y - top) / (T1 - T0), q;
        if (t === T0) {
            q = this._fxa(o.sea ? ['fx9_bubble_l'] : ['fx9_star_l'], o.x, o.y, 0, -v, o.sea ? 1.6 : 2, T1 - T0, 0.5, 0.5, false, 0);
            q.vr = o.sea ? 0 : 16;
        }
        if (t > T0 && t < T1) {
            var y = o.y - v * (t - T0);
            if (o.sea) {
                if ((t & 1) === 0) {
                    q = this._fxa([(t & 2) ? 'fx9_bubble_s' : 'fx9_bubble_m'], o.x + (Math.random() * 10 - 5), y + 6, 0, -0.35, 1, 34, 0.5, 0.5, false, 0);
                    q.fade = true; q.f0 = 0.5;
                }
            } else {
                q = this._fxa(PRView.TWK, o.x + (Math.random() * 8 - 4), y + 6, 0, 0.2, 0.9, 5, 0.5, 0.5, false, 0xffe9a0);
                q.fade = true;
            }
        }
        if (t === T1) {
            this._fx9(PRView.POLE9, o.x, top + 24, 0.8, 4);
            this._stars(o.x, top + 24, 8);
            this.shake(1.5); this._vib(0.03);
        }
        if (t >= T1 && t < T1 + 66 && (t % 3) === 0) {
            var c = this._fxa(PRView.COINS, o.x + (Math.random() * 16 - 8), top + 8, (Math.random() - 0.5) * 3.2, -(0.4 + Math.random()),
                              1, 4, 0.5, 0.5, false, 0);
            c.loop = true; c.life = 120; c.g = o.sea ? 0.03 : 0.06; c.fade = true; c.f0 = 0.7;
            if ((t % 9) === 0) {
                var j = ((t / 9) | 0) % 3;
                var b = this._fxa([o.sea ? PRView.BUB9[j] : PRView.STAR9[j]], o.x + (Math.random() * 16 - 8), top + 16,
                                  (Math.random() - 0.5) * 2.4, o.sea ? 0.3 : -(0.3 + Math.random() * 0.6), 1, 100, 0.5, 0.5, false, 0);
                b.g = o.sea ? -0.006 : 0.04; b.vr = o.sea ? 0 : 8; b.fade = true; b.f0 = 0.5;
            }
        }
        if (t > T1 + 70) this._pipeFx = null;
    },
    /** Cứu người cuối lâu đài: bung hoa giấy ở chỗ người được cứu rồi mưa hoa giấy + dây giấy suốt lời cảm ơn. */
    _partyStep: function (o) {
        var t = o.t++, wd = this.wd, q, i;
        if (!PRArt.frame('cf9_paper_1')) { this._party = null; return; }
        if (t === 0 && o.x !== undefined) {
            this._fx9(PRView.POLE9, o.x, o.y, 0.6, 4);
            this._stars(o.x, o.y, 8);
            for (i = 0; i < 16; i++) {
                var a = -Math.PI * (0.15 + 0.7 * i / 15);
                q = this._fxa([PRView.CF9[i % 8]], o.x, o.y, Math.cos(a) * (1.2 + Math.random()), Math.sin(a) * (2 + Math.random() * 1.5),
                              1.4, 120, 0.5, 0.5, false, 0);
                q.g = 0.06; q.sw = 0.15 + Math.random() * 0.15; q.ph = Math.random() * 6.3; q.vr = (Math.random() - 0.5) * 10;
                q.fade = true; q.f0 = 0.7;
            }
        }
        if (t < PRView.PARTY_F && (t % 3) === 0) {
            var rib = (t % 12) === 0, x = wd.camX + Math.random() * this.viewW;
            q = this._fxa([rib ? PRView.RIB9[((t / 12) | 0) % 6] : PRView.CF9[((t / 3) | 0) % 8]], x, 8, (Math.random() - 0.5) * 0.5,
                          rib ? 0.55 : 0.7 + Math.random() * 0.3, rib ? 1.3 : 1.4, 200, 0.5, 0.5, false, 0);
            q.g = 0.002; q.sw = rib ? 0.05 : 0.1 + Math.random() * 0.15; q.ph = Math.random() * 6.3;
            q.vr = (Math.random() - 0.5) * (rib ? 2 : 7); q.fade = true; q.f0 = 0.8;
        }
        if (t > PRView.PARTY_F) this._party = null;
    },

    _drawFx: function () {
        for (var i = 0; i < this._fxp.length; i++) {
            var p = this._fxp[i], sp = p.sp;
            if (p.t < 0) { if (sp.isVisible()) sp.setVisible(false); continue; }
            var n = p.seq.length, f = p.loop ? ((p.t / p.per) | 0) % n : Math.min(n - 1, (p.t / p.per) | 0);
            if (f !== p.f) {
                p.f = f;
                var fr = PRArt.frame(p.seq[f]);
                if (fr) sp.setSpriteFrame(fr);
                if (!p.sw) sp.setScale((p.fl ? -0.25 : 0.25) * p.s, 0.25 * p.s);
            }
            if (p.sw) sp.setScale(0.25 * p.s * Math.cos(p.ph + p.t * p.sw), 0.25 * p.s);      // hoa giấy lật: co giãn ngang
            if (p.vr) p.rot += p.vr;
            if (p.rot) { sp.setRotation(p.rot); sp._r = 1; } else if (sp._r) { sp.setRotation(0); sp._r = 0; }
            if (p.fade) {
                var a0 = p.f0 * p.life;
                sp.setOpacity(p.t <= a0 ? 255 : Math.max(0, Math.round(255 * (1 - (p.t - a0) / (p.life - a0))))); sp._op = 1;
            } else if (sp._op) { sp.setOpacity(255); sp._op = 0; }
            sp.setPosition(p.x, 240 - p.y);
            if (!sp.isVisible()) sp.setVisible(true);
        }
    }
});

PRView.VIEW_MAX = 704;
PRView._seqA = function (p, n) { var a = []; for (var i = 1; i <= n; i++) a.push(p + i); return a; };
PRView.UP_ROWS = 5;            // hàng ô vẽ thêm trên nóc khu (camera nâng tối đa 90 px)
PRView.BRIDGE_DY = 10;         // mặt ván cầu t2_bridge_* ở hàng 40 / 64 ảnh -> nhích ô lên 10 px để chân đứng đúng ván
// Mép ô theme v9 (px engine): cỏ / tuyết / đá / xích Codex vẽ nhô TRÊN mặt đứng thật -> mặt đất thật thấp hơn mép va chạm
// (anh 13/11 "bệ cờ, gạch, nhân vật đứng lơ lửng, cách nền vài pixel"). Ô mặt (top / pil_top) đẩy lên + giãn giữ đáy,
// tán cây / cầu boss (dưới trống) đẩy lên nguyên ô. SINH bởi `py -3 tools/pipo2/lip.py`, đừng sửa tay.
// LIP-BAT-DAU
PRView.LIP = {t2_canopy_left: 2, t2_canopy_mid: 2, t2_canopy_right: 2, t2_cloud_left: 1, t2_cloud_mid: 1,
    t2_cloud_right: 1, t9_c1_bridge: 0.25, t9_c2_bridge: 0.25, t9_c3_bridge: 6.5, t9_c8_bridge: 5,
    t9_o1_pil_top_S: 1.5, t9_o1_top_L: 1.75, t9_o1_top_M: 1.75, t9_o1_top_R: 1.75, t9_o2_pil_top_S: 1.5,
    t9_o2_top_L: 2, t9_o2_top_M: 2, t9_o2_top_R: 2, t9_o3_canopy_L: 0.5, t9_o3_canopy_M: 0.5, t9_o3_canopy_R: 0.5,
    t9_o3_pil_top_S: 1.5, t9_o3_top_L: 2, t9_o3_top_M: 2, t9_o3_top_R: 2, t9_o4_pil_top_S: 2, t9_o4_top_L: 2.25,
    t9_o4_top_M: 2.25, t9_o4_top_R: 2.25, t9_o5_canopy_L: 0.75, t9_o5_canopy_M: 0.75, t9_o5_canopy_R: 0.75,
    t9_o6_canopy_L: 3.25, t9_o6_canopy_M: 3.25, t9_o6_canopy_R: 3.25, t9_o6_pil_top_S: 2.25, t9_o6_top_L: 2,
    t9_o6_top_M: 2, t9_o6_top_R: 2, t9_o7_pil_top_S: 1.25, t9_o7_top_L: 2.25, t9_o7_top_M: 2.25, t9_o7_top_R: 2.25,
    t9_o8_pil_top_S: 2.25, t9_o8_top_L: 2, t9_o8_top_M: 2, t9_o8_top_R: 2 };
PRView.LIP_BOT = {t2_canopy_left: 13.5, t2_canopy_mid: 13.5, t2_canopy_right: 13.5, t9_o3_canopy_L: 14.75,
    t9_o3_canopy_M: 14.75, t9_o3_canopy_R: 14.75, t9_o5_canopy_L: 13.25, t9_o5_canopy_M: 13.25,
    t9_o5_canopy_R: 13.25, t9_o6_canopy_L: 12.5, t9_o6_canopy_M: 12.5, t9_o6_canopy_R: 12.5 };
// LIP-KET-THUC
PRView.PILLAR_SINK = 6;        // trụ đá đứng trong nước: đáy cắm sâu 6 px dưới mép ô mặt nước (sóng t_water_top che)
PRView.TRUNK_TUCK = 1;         // thân cây / thân nấm lót sau tán thêm 1 px quá đáy phần đặc
PRView.SMALL_K = 1.28;         // Pipo nhỏ vẽ to 1,28 (hộp va chạm giữ 16 px)
PRView.PRINCESS_K = 0.92;      // công chúa trong màn ~28 px (Pipo lớn 32, Pipo nhỏ ~20)
PRView.POLE_CX = 7.875;        // tâm cột t9_pole trong ô (ảnh x 26..37 / 64)
PRView.POLE_X = { ps_pole: 32, pb_pole: 62, pf_pole: 63 };      // trục hai nắm tay ôm cột (ảnh px, v9_flag)
// Số đo mockup (1536x1024): ống rộng 130 = 2 ô, bậc thang 181 = 3 ô -> ô = 65 px = 6,35% chiều cao; Pipo lớn 133 px
// = 2 ô; viền cỏ mặt đất ở y 682 -> cách đáy 33,4%.
PRView.TILE_H = 65 / 1024;
PRView.GROUND_Y = 342 / 1024;
PRView.HUD_H = 40;
PRView.LEDGE = [['t2_canopy_left', 't2_canopy_mid', 't2_canopy_right'], ['t2_cloud_left', 't2_cloud_mid', 't2_cloud_right'],
    ['t2_shroom_cap_L', 't2_shroom_cap_M', 't2_shroom_cap_R']];
// Đáy biển (Codex v7_kits, 12/11): cột L / M1 / M2 (xen kẽ theo cột) / R / S (hẹp); hàng mặt cát / ruột / đáy
PRView.seaCol = function (wd, c, r) {
    var l = wd.tile(c - 1, r) === 35 || c <= 0, rr = wd.tile(c + 1, r) === 35 || c >= wd.W - 1;
    return !l && !rr ? 'S' : !l ? 'L' : !rr ? 'R' : (c & 1) ? 'M2' : 'M1';
};
PRView.seaTop = function (wd, c, r, above) { return r > 2 && above !== 35; };     // đá treo sát mặt nước: không cát
PRView.seaTile = function (wd, c, r, above) {
    var k = PRView.seaCol(wd, c, r);
    if (PRView.seaTop(wd, c, r, above)) return 't2_sea_top_' + k;
    if (r < 12 && wd.tile(c, r + 1) !== 35 && k !== 'S') return 't2_sea_bot_' + k;
    return 't2_sea_mid_' + k;
};
// [sát tán | thân][hẹp, mép trái, mép phải, giữa] (chỉ số = trái có thân ? 2 : 0 + phải có thân ? 1 : 0)
PRView.TRUNK = [['t2_trunk_joint_s', 't2_trunk_joint_l', 't2_trunk_joint_r', 't2_trunk_joint_m'],
    ['t2_trunk_body_s', 't2_trunk_body_l', 't2_trunk_body_r', 't2_trunk_body_m']];
PRView.CAM_MARGIN = 22;
PRView.CAM_MAX = 90;
PRView.SKY = { day: [27, 139, 242], night: [26, 46, 98] };
PRView.CLIP_FAR = 100000;
PRView.DEEP = cc.color(158, 158, 158);
PRView.LIT = cc.color(255, 255, 255);
PRView.THEME = { water: 0, day: 1, night: 1, cave: 2, castle: 3 };
PRView.BG_TINT = { c1: cc.color(140, 140, 150) };
// nước = 0: viết `THEME[t] || 1` là biến màn nước thành màn ngày (đất cỏ thay đá biển, lỗi 12/11)
PRView.themeNo = function (t) { var n = PRView.THEME[t]; return n === undefined ? 1 : n; };
PRView.BRICK = ['t_brick', 't_brick', 't_brick_ug', 't_brick_castle'];
PRView.SOLID = ['t_solid', 't_solid', 't_solid_ug', 't_ground_castle'];   // lâu đài: một kiểu gạch xám như bản cũ
PRView.Q = ['t_q0', 't_q1', 't_q2', 't_q1'];
PRView.COIN = ['t_coin0', 't_coin1', 't_coin2', 't_coin3'];
// Pipo đi: px cho mỗi khung trong chu kỳ 8 khung (sải giãn cho nhịp êm — xem ghi chú bản cũ)
PRView.STRIDE_B = 4.2;
PRView.STRIDE_S = 2.6;
PRView.WALK = {
    pb_: ['pb_walk1', 'pb_walk2', 'pb_walk3', 'pb_walk4', 'pb_walk5', 'pb_walk6', 'pb_walk7', 'pb_walk8'],
    pf_: ['pf_walk1', 'pf_walk2', 'pf_walk3', 'pf_walk4', 'pf_walk5', 'pf_walk6', 'pf_walk7', 'pf_walk8'],
    ps_: ['ps_walk1', 'ps_walk2', 'ps_walk3', 'ps_walk4', 'ps_walk5', 'ps_walk6', 'ps_walk7', 'ps_walk8']
};
PRView.DUST = ['fx_dust1', 'fx_dust2', 'fx_dust3', 'fx_dust4', 'fx_dust5'];
// v9 (plumber-art/v9_fx, v9_fire, v9_flag; atlas pr_v9)
PRView.STOMP9 = PRView._seqA('fx9_stomp_', 4); PRView.RING9 = PRView._seqA('fx9_ring_', 4); PRView.DUST9 = PRView._seqA('fx9_dust_', 4);
PRView.STOMP9B = PRView.STOMP9.slice(1);   // loé dẫm bỏ khung chấm đầu (khung 1 chỉ ~11 px ảnh, 4 khung dừng hình không thấy)
PRView.HURT9 = PRView._seqA('fx9_hurt_', 4); PRView.SLIDE9 = PRView._seqA('fx9_slide_', 4); PRView.BURN9 = PRView._seqA('fx9_burn_', 5);
PRView.POOF9 = PRView._seqA('fx9_poof_', 4); PRView.SPLASH9 = PRView._seqA('fx9_splash_', 5); PRView.POLE9 = PRView._seqA('fx9_pole_', 4);
PRView.STAR9 = ['fx9_star_l', 'fx9_star_m', 'fx9_star_s'];
PRView.BOOM = PRView._seqA('fire9_boom_', 5); PRView.MUZZLE9 = PRView._seqA('fire9_muzzle_', 3);
PRView.MOUTH9 = PRView._seqA('sk9_boss_mouth_', 3); PRView.SMOKE9 = PRView._seqA('sk9_smoke_', 4);
PRView.HIT = ['fx_hit1', 'fx_hit2', 'fx_hit3', 'fx_hit4'];
PRView.TWK = ['fx_twk1', 'fx_twk2', 'fx_twk3', 'fx_twk4'];
PRView.STAR_TINT = [0xffd060, 0x80ff80, 0xff8080, 0x80c0ff];
PRView.COINS = ['coin0', 'coin1', 'coin2', 'coin1'];
// hiệu ứng qua màn (plumber-art/v9_end, atlas pr_end, 13/11): pháo hoa nóng / lạnh / xanh lá + tên lửa, hoa giấy + dây giấy
PRView.FW9 = [PRView._seqA('fw9_warm_', 5), PRView._seqA('fw9_cool_', 5), PRView._seqA('fw9_green_', 5)];
PRView.FW_TINT = [0xffd27a, 0xa8ecff, 0xc8ff8a];     // kim tuyến cùng màu pháo
PRView.ROCKET9 = PRView._seqA('fw9_rocket_', 4);
PRView.CF9 = PRView._seqA('cf9_paper_', 8); PRView.RIB9 = PRView._seqA('cf9_ribbon_', 6);
PRView.BUB9 = ['fx9_bubble_l', 'fx9_bubble_m', 'fx9_bubble_s'];
PRView.PARTY_F = 180;                                // mưa hoa giấy (khung); mảnh rơi 200 khung, lời cảm ơn chờ rơi hết

/** ['p1', 'p2', ...] cho dãy khung p1..pn. */
PRView._seq = function (p, n) {
    var a = [];
    for (var i = 1; i <= n; i++) a.push(p + i);
    return a;
};
/** Khung thứ mấy (0..n-1) theo quãng đường d, mỗi khung `per` px. */
PRView._step = function (d, per, n) {
    var q = Math.floor(d / per) % n;
    return q < 0 ? q + n : q;
};
/**
 * Vỏ rùa / bọ thép (st 1 nằm, 2 trượt, 3 bị cụng lật ngửa, 99 chết). Trượt: mai xoay 4 khung 15 / s theo hướng chạy.
 * Sắp tỉnh (SHELL_WAKE): SHELL_PEEK khung cuối rung; rùa có khung ló: ló mắt, SHELL_OUT khung cuối thò đầu + chân.
 */
PRView._shell = function (v, e, t, sh, spin, peek) {
    if (e.st === 99) { v._put(sh, e.x + 8, e.y - 8, false, true, 3); return; }
    if (e.st === 3) { v._put(sh, e.x + 8, e.y - v._size(sh)[1] / 2, false, true, 3); return; }
    if (e.st === 2) { v._putB(spin[(t >> 2) & 3], e.x + 8, e.y, e.dir > 0, false, 3); return; }
    var left = PRFeel.SHELL_WAKE - e.t, n = sh, wob = 0;
    if (left <= PRFeel.SHELL_PEEK) {
        if (peek && left <= PRFeel.SHELL_OUT) n = peek[1];
        else { wob = ((t >> 1) & 1) * 2 - 1; if (peek) n = peek[0]; }
    }
    v._putB(n, e.x + 8 + wob, e.y, n !== sh && e.dir > 0, false, 3);
};

/**
 * Vẽ từng loại vật (this = PRView, e = vật engine, x mép trái, y ĐÁY). Khung đi chọn theo QUÃNG ĐƯỜNG (chân bám đất).
 * Rùa / bọ thép / cây bẫy / sao: bộ cũ vẽ lại nhiều khung (plumber-art/v3 -> pr_mobs, tools/pipo2/mobs.py); mọi trạng thái
 * một con cùng màu da + mai: dẫm rùa chong chóng ra đúng con rùa đó (anh 11/11). Nấm nâu / nấm lớn / 1-UP / sao: mẫu mới
 * plumber-art/v4 (m4_*, anh chọn 12/11) thay hình cũ sát nhân vật có sẵn.
 */
PRView.A = {
    bolete: PRView._seq('m4_bolete_walk_', 6), boleteSquash: PRView._seq('m4_bolete_squash_', 2),
    tortG: PRView._seq('m3_tort_g_walk_', 6), tortO: PRView._seq('m3_tort_r_walk_', 6),
    shellG: 'm3_tort_g_shell_1', shellO: 'm3_tort_r_shell_1',
    peekG: PRView._seq('m3_tort_g_peek_', 2), peekO: PRView._seq('m3_tort_r_peek_', 2),
    spinG: PRView._seq('m3_tort_g_spin_', 4), spinO: PRView._seq('m3_tort_r_spin_', 4),
    beetle: PRView._seq('m3_beetle_walk_', 4), beetleShell: 'm3_beetle_shell_1', beetleSpin: PRView._seq('m3_beetle_spin_', 4),
    heliG: PRView._seq('m3_heli_g_fly_', 4), heliO: PRView._seq('m3_heli_r_fly_', 4),
    flytrap: PRView._seq('m3_trap_bite_', 5), trapBite: [0, 1, 2, 3, 4, 3, 2, 1],
    // World 2-8 (plumber-art/v5, m5_*)
    fishG: PRView._seq('m5_fish_g_swim_', 4), fishO: PRView._seq('m5_fish_o_swim_', 4), jelly: PRView._seq('m5_jelly_swim_', 4),
    imp: PRView._seq('m5_imp_hover_', 4), impThrow: PRView._seq('m5_imp_throw_', 2), egg: PRView._seq('m5_egg_spin_', 2),
    spiky: PRView._seq('m5_spiky_walk_', 4), mech: PRView._seq('m5_mech_walk_', 4), mechThrow: PRView._seq('m5_mech_throw_', 2),
    wrench: 'wrench', rocket: PRView._seq('m5_rocket_fly_', 3),
    boss: ['boss_walk1', 'boss_walk2', 'boss_walk3', 'boss_walk4'], bossOpen: 'boss_inhale', bossFire: 'boss_fire',
    bossJump: 'boss_jump', bossFlame: 'boss_flame', helper: ['helper1', 'helper2', 'helper3'],
    princess: ['princess1', 'princess2', 'princess3'],
    shroom: 'm4_it_grow_idle_1', oneup: 'm4_it_1up_idle_1', flower: 'it_fire', star: PRView._seq('m4_it_star_twinkle_', 4),
    shot: 'fireball',
    spring: ['spring0', 'spring_mid', 'spring1'], lava: 'lava_blob', fbar: 'fbar', lift: 'lift',
    castle: 'goal_castle',
    // v9 (12/11): cờ đầu boss (đỉnh cột: mặt giận; đang hạ: mắt xoáy), đạn lửa + đuôi, kỹ năng quái
    goal: PRView._seqA('flag_wave_', 4), goalDown: PRView._seqA('flag_down_', 4),
    ball9: PRView._seqA('fire9_ball_', 4), tail9: PRView._seqA('fire9_tail_', 3),
    flame9: PRView._seqA('sk9_boss_flame_', 4), wrench9: PRView._seqA('sk9_wrench_', 4), egg9: PRView._seqA('sk9_egg_', 4),
    fbar9: PRView._seqA('sk9_fbar_', 4), exhaust9: PRView._seqA('sk9_exhaust_', 3)
};
PRView.EF = {
    bolete: function (e, t) {
        var A = PRView.A;
        // bị dẫm: 5 khung đầu mũ ép xuống (mắt nhắm), sau đó bẹp dí (mắt xoáy) tới khi biến mất
        if (e.st === 1) { this._putB(A.boleteSquash[e.a < 5 ? 0 : 1], e.x + 8, e.y, e.dir > 0, false, 3); return; }
        var n = A.bolete[PRView._step(e.dir > 0 ? e.x : -e.x, 4, 6)];             // 6 khung / 24 px đường đi
        if (e.st === 99) { this._put(n, e.x + 8, e.y - 8, e.dir > 0, true, 3); return; }
        this._putB(n, e.x + 8, e.y, e.dir > 0, false, 3);
    },
    tortoise: function (e, t) {
        var A = PRView.A, o = e.o.color === 'o';
        if (e.st === 0) {                                            // 6 khung / 24 px đường đi
            var seq = o ? A.tortO : A.tortG;
            this._putB(seq[PRView._step(e.dir > 0 ? e.x : -e.x, 4, 6)], e.x + 8, e.y, e.dir > 0, false, 3);
            return;
        }
        PRView._shell(this, e, t, o ? A.shellO : A.shellG, o ? A.spinO : A.spinG, o ? A.peekO : A.peekG);
    },
    beetle: function (e, t) {
        var A = PRView.A;
        if (e.st === 0) { this._putB(A.beetle[PRView._step(e.dir > 0 ? e.x : -e.x, 4, 4)], e.x + 8, e.y, e.dir > 0, false, 3); return; }
        PRView._shell(this, e, t, A.beetleShell, A.beetleSpin, null);
    },
    heli: function (e, t) {
        var A = PRView.A, seq = e.o.color === 'o' ? A.heliO : A.heliG;
        if (e.st === 99) { this._put(seq[0], e.x + 8, e.y - 8, e.dir > 0, true, 3); return; }
        this._putB(seq[((t / 5) | 0) & 3], e.x + 8, e.y, e.dir > 0, false, 3);     // chong chóng 12 khung / s
    },
    flytrap: function (e, t) {
        // sau ô (z 1): thân ống che phần chưa trồi -> cây bẫy không bao giờ lơ lửng giữa ống (anh 11/11 chê cây bản cũ).
        // Khung đặt đáy (gốc thân cắt phẳng): đáy = đỉnh phần đã trồi + cao khung há to nhất (>= TRAP_H: trồi hết vẫn ngập ống)
        if (e.h <= 0) return;
        var A = PRView.A, n = A.flytrap[A.trapBite[((t / 6) | 0) & 7]];
        this._putB(n, e.x + 8, e.y - e.h + this._size(A.flytrap[0])[1], false, false, 1);
    },
    fish: function (e, t) {
        var A = PRView.A, seq = e.o.color === 'o' ? A.fishO : A.fishG, n = seq[((t / 7) | 0) & 3];
        if (e.st === 99) { this._put(n, e.x + 8, e.y - 8, e.dir > 0, true, 3); return; }
        // cá nhảy: nghiêng theo đường bay (lên chúc đầu lên, xuống chúc đầu xuống)
        var rot = e.o.leap ? Math.max(-50, Math.min(50, e.vy * 9)) * (e.dir > 0 ? 1 : -1) : 0;
        var sp = this._putB(n, e.x + 8, e.y, e.dir > 0, false, 3);
        if (sp && rot) { sp.setRotation(rot); sp._r = rot; }
    },
    jelly: function (e, t) {
        var A = PRView.A, k;
        if (e.st === 99) { this._put(A.jelly[0], e.x + 8, e.y - 12, false, true, 3); return; }
        // đẩy lên: bóp dần (1 -> 2 -> 3); chìm: thả lỏng (4 rồi 1)
        if (e.st === 1) k = e.t > PRFeel.JELLY_UP_T * 2 / 3 ? 1 : e.t > PRFeel.JELLY_UP_T / 3 ? 2 : 3;
        else k = ((t >> 4) & 1) ? 0 : 3;
        this._putB(A.jelly[k], e.x + 8, e.y, false, false, 3);
    },
    imp: function (e, t) {
        var A = PRView.A, n;
        if (e.fireT > 8) n = A.impThrow[0]; else if (e.fireT > 0) n = A.impThrow[1]; else n = A.imp[((t / 8) | 0) & 3];
        if (e.st === 99) { this._put(n, e.x + 12, e.y - 14, e.dir > 0, true, 3); return; }
        this._putB(n, e.x + 12, e.y, e.dir > 0, false, 3);
    },
    spikyegg: function (e, t) {
        if (e.st === 99) { this._put(PRView.A.egg[0], e.x + 8, e.y - 8, false, true, 3); return; }
        // trứng gai v9 đang rơi: lăn 4 khung + vệt tốc độ phía sau (ảnh vẽ vệt bên TRÁI: lật theo hướng bay)
        if (PRArt.frame('sk9_egg_1')) { this._putB(PRView.A.egg9[(t >> 2) & 3], e.x + 8, e.y, e.vx < 0, false, 3); return; }
        this._putB(PRView.A.egg[(t >> 3) & 1], e.x + 8, e.y, false, false, 3);
    },
    spiky: function (e, t) {
        var A = PRView.A, n = A.spiky[PRView._step(e.dir > 0 ? e.x : -e.x, 3, 4)];
        if (e.st === 99) { this._put(n, e.x + 8, e.y - 8, e.dir > 0, true, 3); return; }
        this._putB(n, e.x + 8, e.y, e.dir > 0, false, 3);
    },
    mech: function (e, t) {
        var A = PRView.A, n;
        if (e.fireT > 8) n = A.mechThrow[0]; else if (e.fireT > 0) n = A.mechThrow[1];
        else n = A.mech[PRView._step(e.x * (e.b || 1), 3, 4)];
        if (e.st === 99) { this._put(n, e.x + 8, e.y - 13, e.dir > 0, true, 3); return; }
        this._putB(n, e.x + 8, e.y, e.dir > 0, false, 3);
    },
    wrench: function (e, t) {
        // cờ lê v9 (đã vẽ vệt xoay): đổi khung theo nhịp thay cho xoay cả hình
        if (PRArt.frame('sk9_wrench_1')) { this._put(PRView.A.wrench9[((t / 3) | 0) & 3], e.x + 6, e.y - 6, e.vx > 0, false, 4, 0.75, 0.75); return; }
        this._put(PRView.A.wrench, e.x + 6, e.y - 6, e.vx > 0, false, 4, 1, 1, (e.phase * 57.3) % 360);
    },
    rocket: function (e, t) {
        var A = PRView.A, n = A.rocket[((t / 5) | 0) % 3];
        if (e.st === 99) { this._put(n, e.x + 11, e.y - 8, e.dir > 0, true, 3); return; }
        // lửa đuôi phụt sau tên lửa (mép trái ảnh = miệng đuôi, ảnh phụt về phải cho tên lửa bay trái)
        if (PRArt.frame('sk9_exhaust_1')) this._put(A.exhaust9[((t / 2) | 0) % 3], e.x + 11 - e.dir * 15, e.y - 8, e.dir > 0, false, 3, 0.7, 0.7);
        this._putB(n, e.x + 11, e.y, e.dir > 0, false, 3);
    },
    lift: function (e) { this._put(PRView.A.lift, e.x + e.w / 2, e.y + 4, false, false, 3, e.w / 24, 1); },
    spring: function (e) {
        var A = PRView.A, k = e.a > 5 ? 2 : e.a > 1 ? 1 : 0, n = A.spring[k];
        var h = this._size(n)[1];
        this._put(n, e.x + 8, e.y - (e.h - e.a) / 2, false, false, 3, 1, (e.h - e.a) / h);
    },
    firebar: function (e, t) {
        var n = e.o.len || 6, nf = PRArt.frame('sk9_fbar_1'), A = PRView.A;
        for (var i = 0; i < n; i++) {
            var bx = e.a + Math.cos(e.phase) * i * 8, by = e.b + Math.sin(e.phase) * i * 8;
            if (nf) this._put(A.fbar9[(((t / 3) | 0) + i) & 3], bx, by, false, false, 3, 0.8, 0.8);
            else this._put(A.fbar, bx, by, false, false, 3, 1, 1, ((t >> 2) & 3) * 90);
        }
    },
    lavablob: function (e) { if (e.st) this._putB(PRView.A.lava, e.x + 8, e.y, false, e.vy > 0, 3); },
    boss: function (e, t) {
        var A = PRView.A, n;
        if (e.st === 10) {
            // cầu sập: rơi vùng vẫy (lắc + nghiêng), qua mặt dung nham thì nằm SAU ô -> chìm dần, rơi hẳn mới tính
            var bsp = this._putB(A.bossJump, e.x + 16 + Math.sin(e.t * 0.6) * 1.5, e.y, e.dir > 0, false, e.y - 22 > PRWorld.GROUND_Y ? 1 : 3);
            if (bsp) { var br = Math.sin(e.t * 0.35) * 12; bsp.setRotation(br); bsp._r = br; }
            return;
        }
        if (!e.top && e.st < 9) n = A.bossJump;
        else if (e.fireT) n = e.fireT >= 2 ? A.bossFire : A.bossOpen;
        else n = A.boss[(t >> 3) & 3];
        this._putB(n, e.x + 16, e.y, e.dir > 0, e.st === 99, 3);
    },
    bossfire: function (e, t) {
        // hơi lửa boss v9: đầu lửa bên trái (bay trái), lật khi bay phải
        if (PRArt.frame('sk9_boss_flame_1')) { this._put(PRView.A.flame9[((t / 3) | 0) & 3], e.x + 14, e.y - 4, e.vx > 0, false, 3, 0.8, 0.8); return; }
        this._put(PRView.A.bossFlame, e.x + 12, e.y - 4, e.vx > 0, false, 3);
    },
    helper: function (e, t) {
        // lâu đài cuối (8-4): công chúa thay giọt nước — QUAY MẶT sang trái về phía Pipo đi tới, cỡ theo Pipo (PRINCESS_K)
        var A = PRView.A, pr = e.o.princess, n = (pr ? A.princess : A.helper)[(t >> 4) % 3];
        if (!pr) { this._putB(n, e.x + 8, e.y, false, false, 3); return; }
        var k = PRView.PRINCESS_K, h = this._size(n)[1] * k;
        this._put(n, e.x + 8, e.y - h / 2, true, false, 3, k, k);
    },
    goal: function (e, t) {
        // cờ đầu boss (v9_flag): mép phải = vòng buộc cột (lệch 1,5 px qua tâm cột), treo bên trái cột; trên đỉnh mặt giận
        // phần phật, đang hạ thì mắt xoáy (anh 12/11 "vẽ cờ hình chữ nhật hình đầu boss, kéo xuống như hạ boss")
        var A = PRView.A, wd = this.wd, down = wd._goalFlag === e && wd.mode !== 'play';
        var n = (down ? A.goalDown : A.goal)[((t / 8) | 0) & 3], sz = this._size(n), pc = e.x + 8 + PRView.POLE_CX;
        this._put(n, pc + 1.5 - sz[0] / 2, e.y - sz[1] / 2, false, false, 2);
    },
    castle: function (e) { this._putB(PRView.A.castle, e.x + 40, e.y, false, false, 2); },
    shroom: function (e) { this._putB(PRView.A.shroom, e.x + 8, e.y, false, false, e.st === 0 ? 1 : 3); },
    oneup: function (e) { this._putB(PRView.A.oneup, e.x + 8, e.y, false, false, e.st === 0 ? 1 : 3); },
    flower: function (e) { this._putB(PRView.A.flower, e.x + 8, e.y, false, false, e.st === 0 ? 1 : 3); },
    star: function (e, t) { this._putB(PRView.A.star[((t / 6) | 0) & 3], e.x + 8, e.y, false, false, e.st === 0 ? 1 : 3); },
    shot: function (e, t) {
        // quả lửa v9 (anh 12/11 "đạn nhỏ và ko đã mắt"): quả xoáy 4 khung to ~12 px + đuôi lửa nối vào tâm quả, nghiêng theo
        // đường bay; vệt tia lửa rơi sau đuôi ở PRView.step. Thiếu khung v9 thì sao chổi cũ.
        var dir = e.vx < 0 ? -1 : 1, a = Math.atan2(e.vy, Math.abs(e.vx) || 1), rot = dir * a * 57.3, A = PRView.A;
        var cx = e.x + 4, cy = e.y - 4;
        if (!PRArt.frame('fire9_ball_1')) {
            var s0 = 0.8 + 0.06 * Math.sin(t * 0.9);
            this._put(A.shot, cx, cy, dir < 0, false, 4, s0, s0, rot);
            return;
        }
        var tn = A.tail9[((t / 3) | 0) % 3], ts = 0.62, d = (this._size(tn)[0] / 2 - 1.5) * ts;
        this._put(tn, cx - dir * Math.cos(a) * d, cy - Math.sin(a) * d, dir < 0, false, 4, ts, ts, rot);
        var bs = 0.72 + 0.05 * Math.sin(t * 0.9);
        this._put(A.ball9[((t / 3) | 0) & 3], cx, cy, dir < 0, false, 4, bs, bs, 0);
    },
    vine: function (e) {
        var top = e.y - e.h;
        this._put('t_vine_top', e.x + 8, top + 8, false, false, 1);
        for (var vy = top + 16; vy < e.y; vy += 16) this._put('t_vine', e.x + 8, vy + 8, false, false, 1);
    }
};
