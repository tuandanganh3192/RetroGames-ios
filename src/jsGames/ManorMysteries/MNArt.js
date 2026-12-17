// FILE: src/jsGames/ManorMysteries/MNArt.js
/**
 * Ảnh + chữ Manor Mysteries. Mọi ảnh là mảnh Codex (tools/mn/cut_kit.py -> res/ManorMysteries/ui/<tên>.webp); code chỉ đặt,
 * co giãn, xoay, tô màu - không tự vẽ hình.
 *
 * Toạ độ ẢO: mỗi màn dựng trên một "stage" bề ngang 1080 / u (stage.setScale(k * u), k = winW / 1080, u = min(1, VH / 1800)
 * cho máy bảng) - xem MNArt.stage(). Chữ TTF tạo ở cỡ x Q (Q = số pixel thật / đơn vị ảo) rồi thu 1/Q để nét (luật chữ mờ).
 *
 *   MNArt.sprite('b_back', 95)              sprite rộng 95 đv (giữ tỉ lệ); MNArt.sprite('c_plaque', 900, 168) ép cả 2 chiều
 *   MNArt.label('PLAY', 44, MNArt.C.cream, {font: 'black', w: 300, align: 'center'}) -> node bọc (getContentSize theo đv)
 *   MNArt.safeTop(winH) -> px tai thỏ phải chừa (ước, Android 15+)
 */
var MNArt = (function () {
    var DIR = 'res/ManorMysteries/ui/', FONT = { bold: 'res/ManorMysteries/fonts/Merriweather-Bold.ttf', reg: 'res/ManorMysteries/fonts/Merriweather-Regular.ttf',
        black: 'res/ManorMysteries/fonts/Merriweather-Black.ttf', round: 'res/ManorMysteries/fonts/Nunito-ExtraBold.ttf',
        hand: 'res/ManorMysteries/fonts/DancingScript-Bold.ttf' };      // chữ viết tay (di chúc, thư, chữ ký) - OFL 1.1, đủ dấu tiếng Việt (13/12)
    var C = {
        cream: cc.color(255, 244, 222), gold: cc.color(255, 214, 102), navy: cc.color(24, 38, 66),
        burgundy: cc.color(124, 22, 36), green: cc.color(26, 92, 58), dim: cc.color(120, 120, 120), white: cc.color(255, 255, 255),
        shadow: cc.color(20, 30, 22), red: cc.color(196, 36, 40), teal: cc.color(0, 104, 112)
    };
    var Q = 1, _missing = {};

    function path(name) { return DIR + name + '.webp'; }

    function has(name) {
        try { return typeof jsb !== 'undefined' && jsb.fileUtils ? jsb.fileUtils.isFileExist(path(name)) : true; } catch (e) { return true; }
    }

    // mảnh có chữ vẽ sẵn: bản tiếng Việt <tên>_vi (Codex vẽ cùng tờ, cùng cỡ) - sprite() tự đổi khi MNText.lang() = 'vi'
    // anh 03/12: bản tiếng Việt chỉ là cheat test -> KHÔNG có ảnh chữ _vi; ảnh có chữ (nút, ruy băng, tab...) dùng luôn bản EN ở mọi
    // ngôn ngữ, chỉ chữ TTF dựng bằng code mới đổi theo ngôn ngữ
    var VI_ART = {};
    function local(name) { return name; }

    /** Sprite từ mảnh kit. w (và h) theo đv ảo; chỉ w = giữ tỉ lệ; không đưa = cỡ gốc. Thiếu file = node rỗng + báo. */
    function sprite(name, w, h) {
        var s;
        name = local(name);
        if (!has(name)) {
            if (!_missing[name]) { _missing[name] = 1; if (typeof MNDiag !== 'undefined') MNDiag.once('mn_missing', path(name)); }
            s = new cc.Node();
            s.setContentSize(cc.size(w || 10, h || w || 10));
            s.setAnchorPoint(0.5, 0.5);
            return s;
        }
        s = new cc.Sprite(path(name));
        s._mn = name;           // tên ảnh: Pop.visBounds bỏ hiệu ứng toả (quầng / tia / pháo) khi đo khối popup
        if (name === 'c_rays') s.setAnchorPoint(412 / 860, 1 - 428 / 860);      // tâm hình tia lệch tâm ảnh: xoay quanh tâm hình
        size(s, w, h);
        return s;
    }

    function size(s, w, h) {
        var cs = s.getContentSize();
        if (!cs.width || !cs.height) return s;
        if (w && h) s.setScale(w / cs.width, h / cs.height);
        else if (w) s.setScale(w / cs.width);
        else if (h) s.setScale(h / cs.height);
        return s;
    }

    /** Bề rộng / cao HIỆN (đv của cha) của sprite đã scale. */
    function w(s) { return s.getContentSize().width * Math.abs(s.getScaleX()); }
    function h(s) { return s.getContentSize().height * Math.abs(s.getScaleY()); }

    /**
     * Nhãn chữ: node bọc (anchor giữa) chứa LabelTTF cỡ size*Q thu 1/Q. o: font 'bold' | 'black', w (bề rộng xuống dòng),
     * align 'left' | 'center' | 'right', shadow (màu bóng, lệch 0,-3), outline (bóng 8 hướng mỏng - dùng cho chữ trên nút).
     */
    var TALL = /[\u1EA4\u1EA6\u1EA8\u1EAA\u1EAE\u1EB0\u1EB2\u1EB4\u1EBE\u1EC0\u1EC2\u1EC4\u1ED0\u1ED2\u1ED4\u1ED6]/;
    function label(str, sz, col, o) {
        o = o || {};
        var node = new cc.Node(), font = FONT[o.font || 'bold'];
        node.setAnchorPoint(0.5, 0.5);
        node.setCascadeOpacityEnabled(true);
        node.setCascadeColorEnabled(false);
        var align = o.align === 'left' ? cc.TEXT_ALIGNMENT_LEFT : o.align === 'right' ? cc.TEXT_ALIGNMENT_RIGHT : cc.TEXT_ALIGNMENT_CENTER;
        var dim = o.w ? cc.size(o.w * Q, 0) : cc.size(0, 0), vAl;
        // chữ HOA tiếng Việt 2 dấu chồng (Ẫ, Ế, Ỗ...): Android cắt dấu trên theo ascent của font -> đo 1 lần rồi dựng
        // lại với khung cao hơn 30 %, canh giữa dọc (bitmap có chỗ cho dấu)
        if (TALL.test(String(str))) {
            var m0 = new cc.LabelTTF(String(str), font, Math.round(sz * Q), dim, align), c0 = m0.getContentSize();
            dim = cc.size(o.w ? o.w * Q : c0.width + 4, c0.height * 1.3);
            vAl = cc.VERTICAL_TEXT_ALIGNMENT_CENTER !== undefined ? cc.VERTICAL_TEXT_ALIGNMENT_CENTER : 1;
        }
        function mk(c) {
            var l = vAl !== undefined ? new cc.LabelTTF(String(str), font, Math.round(sz * Q), dim, align, vAl)
                : new cc.LabelTTF(String(str), font, Math.round(sz * Q), dim, align);
            l.setColor(c);
            l.setScale(1 / Q);
            return l;
        }
        var main = mk(col || C.cream), cs = main.getContentSize(), W = cs.width / Q, H = cs.height / Q;
        node.setContentSize(cc.size(W, H));
        var offs = [];
        if (o.outline) {      // o.ow: nhân độ dày viền (mặc định 1); dày thì thêm vòng trong cho viền liền
            var ow = o.ow || 1;
            offs = [[-2, 0], [2, 0], [0, -2], [0, 2], [-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5], [0, -3.5]].map(function (p) { return [p[0] * ow, p[1] * ow]; });
            if (ow > 1.4) offs = offs.concat([[-1, 0], [1, 0], [0, -1], [0, 1], [-1.3, 0.8], [1.3, 0.8], [-1.3, -0.8], [1.3, -0.8]].map(function (p) { return [p[0] * ow, p[1] * ow]; }));
        }
        else if (o.shadow) offs = [[0, -3]];
        else if (o.thick) {        // nét dày hơn font (mockup vẽ đậm hơn Merriweather Black): 8 bản cùng màu lệch o.thick
            var t = o.thick, d = t * 0.7;
            offs = [[-t, 0], [t, 0], [0, -t], [0, t], [-d, -d], [d, -d], [-d, d], [d, d]];
        }
        for (var i = 0; i < offs.length; i++) {
            var sh = mk(o.outline || o.shadow || col || C.cream);
            sh.setPosition(W / 2 + offs[i][0], H / 2 + offs[i][1]);
            node.addChild(sh, 0);
        }
        main.setPosition(W / 2, H / 2);
        node.addChild(main, 1);
        node._lb = main;
        node._fs = sz; node._font = o.font || 'bold';
        return node;
    }

    /**
     * Chữ nhiều đoạn thường / ĐẬM (lời khai '*từ khoá*', MNText.runs): font 'bold' + 'black', tự xuống dòng ở dấu cách theo maxW.
     * Trả node (anchor giữa, content size = khối chữ) như label(); ._fs = cỡ chữ.
     */
    /**
     * Chữ nhiều đoạn (đậm *...*). Nhanh (anh 01/12 "dừng ở hồ sơ rất lâu" - thẻ lời khai 26-96 ms/thẻ): bề rộng từng từ lấy từ BẢNG
     * ĐỆM (đo 1 lần / từ / font ở cỡ 40, tỉ lệ thẳng theo cỡ) -> xuống dòng / thử cỡ bằng phép tính, không dựng nhãn; lúc dựng gộp các từ
     * liền nhau cùng font + màu trên một dòng thành MỘT nhãn (trước: 1 nhãn / từ).
     */
    var WC = {};
    function wordW(t, f) {
        var k = f + '|' + t, v = WC[k];
        var tb = typeof MNFontW !== 'undefined' && MNFontW[f];
        if (v === undefined && tb) {
            // bảng advance (không tạo texture); ký tự lạ -> đo thật cả từ
            v = 0;
            for (var i = 0; i < t.length; i++) { var a = tb[t.charAt(i)]; if (a === undefined) { v = -1; break; } v += a; }
            if (v >= 0) WC[k] = v; else v = undefined;
        }
        if (v === undefined) {
            var l = new cc.LabelTTF(String(t), FONT[f], Math.round(40 * Q));
            v = WC[k] = l.getContentSize().width / Q / 40;
        }
        return v;
    }
    function richPlan(str, sz, col, maxW, lhK, o) {
        o = o || {};
        var runs = MNText.runs(str), groups = [], cur = [], i, j, bi = 0;
        for (i = 0; i < runs.length; i++) {
            // o.keep: đoạn đậm (tên người 2 chữ, tên phòng) không bị xuống dòng giữa chừng; o.cols[k] = màu đoạn đậm thứ k
            var bc = runs[i].b ? (o.cols && o.cols[bi++]) || o.bcol : null;
            // anh 14/12: đoạn đậm DÀI (> 3 chữ, vd "hộp trang sức phu nhân Violet") vẫn được xuống dòng - giữ liền thì cả câu co nhỏ lọt thỏm
            if (runs[i].b && o.keep && runs[i].t.trim().split(' ').length <= 3) {
                var tt = runs[i].t;
                if (/^ /.test(tt) && cur.length) { groups.push(cur); cur = []; }
                if (tt.trim()) cur.push({ t: tt.trim(), b: true, c: bc });
                if (/ $/.test(tt) && cur.length) { groups.push(cur); cur = []; }
                continue;
            }
            var parts = runs[i].t.split(' ');
            for (j = 0; j < parts.length; j++) {
                if (j > 0 && cur.length) { groups.push(cur); cur = []; }
                if (parts[j]) cur.push({ t: parts[j], b: runs[i].b, c: bc });
            }
        }
        if (cur.length) groups.push(cur);
        var sp = sz * 0.3, x = 0, line = 0, maxX = 0, items = [];
        for (i = 0; i < groups.length; i++) {
            var gw = 0, g = groups[i];
            for (j = 0; j < g.length; j++) {
                // anh 01/12: chữ thường Merriweather Regular, từ khoá Black + màu nhấn (teal đậm mặc định; tên người theo màu người)
                g[j].f = g[j].b ? (o.bfont || 'black') : (o.font || 'reg');      // o.bfont: font từ khoá (truyện mở đầu: Nunito cả câu)
                g[j].col = g[j].b ? g[j].c || (o.outline ? col : C.teal) : col;
                g[j].w = wordW(g[j].t, g[j].f) * sz;
                gw += g[j].w;
            }
            if (x > 0 && x + sp + gw > maxW) { line++; x = 0; }
            else if (x > 0) x += sp;
            for (j = 0; j < g.length; j++) { g[j].line = line; g[j].gi = i; items.push(g[j]); x += g[j].w; }
            maxX = Math.max(maxX, x);
        }
        return { items: items, lines: line + 1, w: maxX, h: (line + 1) * sz * (lhK || 1.27), sp: sp };
    }
    /** Đo (không dựng nhãn): {w, h, lines}. */
    function richMeasure(str, sz, maxW, lhK, o) { var p = richPlan(str, sz, null, maxW, lhK, o); return { w: p.w, h: p.h, lines: p.lines }; }
    function rich(str, sz, col, maxW, lhK, o) {
        o = o || {};
        var P = richPlan(str, sz, col, maxW, lhK, o), it = P.items, lh = sz * (lhK || 1.27), i, j;
        var node = new cc.Node();
        node.setAnchorPoint(0.5, 0.5);
        node.setCascadeOpacityEnabled(true);
        // gộp đoạn: cùng dòng + cùng font + cùng màu -> 1 nhãn ("từ" cùng nhóm nối liền, khác nhóm nối bằng dấu cách)
        var segs = [];
        for (i = 0; i < it.length; i++) {
            var L = segs.length ? segs[segs.length - 1] : null, a = it[i];
            var same = L && L.line === a.line && L.f === a.f && L.col.r === a.col.r && L.col.g === a.col.g && L.col.b === a.col.b;
            if (same) { L.t += (L.gi === a.gi ? '' : ' ') + a.t; L.gi = a.gi; }
            else segs.push({ t: a.t, f: a.f, col: a.col, line: a.line, gi: a.gi, gi0: a.gi });
        }
        var x = 0, line = -1, lastGi = -1, maxX = 0, labs = [], lineW = [];
        for (i = 0; i < segs.length; i++) {
            var s0 = segs[i];
            if (s0.line !== line) { line = s0.line; x = 0; lastGi = -1; }
            else if (s0.gi0 !== lastGi) x += P.sp;
            var lb = label(s0.t, sz, s0.col, { font: s0.f, outline: o.outline });
            var w0 = lb.getContentSize().width;
            labs.push({ n: lb, x: x + w0 / 2, line: line });
            x += w0;
            lastGi = s0.gi;
            maxX = Math.max(maxX, x);
            lineW[line] = x;
        }
        var H = P.lines * lh;
        node.setContentSize(cc.size(maxX, H));
        for (j = 0; j < labs.length; j++) {
            // o.center: mỗi dòng canh giữa bề rộng khối (bóng thoại hướng dẫn)
            if (o.center) labs[j].x += (maxX - lineW[labs[j].line]) / 2;
            labs[j].n.setPosition(labs[j].x, H - (labs[j].line + 0.5) * lh);
            node.addChild(labs[j].n, 1);
        }
        node._fs = sz;
        node._lb = labs.length ? labs[0].n._lb : null;
        node._lines = P.lines;
        return node;
    }

    /** Thu nhãn (chỉ thu, không phóng) cho vừa maxW x maxH đv. */
    function fit(node, maxW, maxH) {
        var cs = node.getContentSize(), s = 1;
        if (maxW && cs.width > maxW) s = Math.min(s, maxW / cs.width);
        if (maxH && cs.height > maxH) s = Math.min(s, maxH / cs.height);
        node.setScale(s);
        return node;
    }

    /**
     * Tai thỏ / lỗ camera (px màn thật): app SDK 36 trên Android 15+ bị ép tràn viền. Harness ép MNArt._safeTop.
     * iOS dọc (08/12): Dynamic Island / tai thỏ = GameUtils.safeTopPx() (px màn thật như hàm này; portal cũ chưa có -> 0).
     * Android giữ nguyên công thức cũ.
     */
    function safeTop(HH) {
        if (MNArt._safeTop !== undefined) return MNArt._safeTop;
        var ios = (typeof GameUtils !== 'undefined' && GameUtils.safeTopPx) ? GameUtils.safeTopPx() : 0;
        if (ios > 0) return ios;
        if (typeof cc === 'undefined' || !cc.sys || cc.sys.os !== cc.sys.OS_ANDROID) return 0;
        var av = parseInt(cc.sys.osVersion, 10) || 0;
        return av >= 15 && HH >= 2100 ? Math.round(HH * 0.042 - 18) : 0;
    }

    /**
     * Stage cho một màn: trả {node, W, H, TY, u, k}. node đã setScale(k*u); W x H = khung ảo; TY = mép trên dùng được
     * (đã trừ tai thỏ). Đồng thời đặt Q cho label().
     */
    function stage(minH) {
        var ws = cc.winSize, k = ws.width / 1080, VH = ws.height / k;
        var u = Math.min(1, VH / (minH || 1800));
        var n = new cc.Node();
        n.setScale(k * u);
        var W = 1080 / u, H = VH / u;
        var vs = cc.view && cc.view.getScaleY ? cc.view.getScaleY() : 1;
        Q = Math.max(0.5, Math.min(3, k * u * vs));
        var st = safeTop(ws.height * vs) / (vs * k * u);
        return { node: n, W: W, H: H, TY: H - st, u: u, k: k, cx: W / 2 };
    }

    // khung vàng quanh màn (screenFrame, g_frm_*) đã bỏ 02/12 theo anh ("Sảnh bỏ viền vàng bao quanh đi")
    /**
     * Đầu sảnh cao t_head_tall (1510 x 1942): 1042 px dưới = t_head_hub (tranh đã duyệt, đáy mờ dần vào nỉ), 900 px trên = trời
     * Codex nối liền (mk_headtall.py). Neo tại mép trên tranh cũ (topY) -> Hale / logo / loading vẫn đo theo khung t_head cũ;
     * màn dài lộ thêm trời. Bề ngang >= W (tablet phủ hết, co đều).
     */
    function headTall(par, cx, topY, W, z) {
        var hd = sprite('t_head_tall', Math.max(1080, W));
        hd.setAnchorPoint(0.5, 1042 / 1942);
        hd.setPosition(cx, topY);
        hd._h0 = 1042;
        par.addChild(hd, z);
        return hd;
    }

    /** Ô sàn theo tên phòng (kit t6 b_f_*). */
    var FLOOR = {
        'Study': 'b_f_oak', 'Library': 'b_f_oak', 'Dining Room': 'b_f_checker', 'Greenhouse': 'b_f_grass', 'Garden': 'b_f_grass',
        'Ballroom': 'b_f_marble', 'Kitchen': 'b_f_corr', 'Parlour': 'b_f_blue', 'Billiard Room': 'b_f_parquet', 'Gallery': 'b_f_marble',
        'Wine Cellar': 'b_f_stone', 'Hall': 'b_f_corr', 'Music Room': 'b_f_parquet', 'Bedroom': 'b_f_red'
    };
    function floorOf(room) { return FLOOR[room] || 'b_f_oak'; }

    /** Mảnh đồ vật t6: 1 ô; đồ 2 ô (giường, bàn dài, thảm dài) mảnh riêng; bàn ở Thư phòng / Thư viện = bàn viết. */
    // hộp ĐẶC (alpha >= 128) từng ảnh đồ, tỉ lệ [x0, y0, x1, y1] gốc trên-trái - biển tên phòng tính phần che theo hộp này
    // OBB-BEGIN (tools/mn/obj_bbox.py)
    var OBB = {"b_o_barrel":[0.01,0.01,0.99,0.99],"b_o_bed2":[0.004,0.005,0.996,0.995],"b_o_billiard2":[0.003,0.008,0.997,0.992],"b_o_bookshelf":[0.01,0.008,0.99,0.992],"b_o_cabinet":[0.007,0.009,0.993,0.991],"b_o_chair":[0.01,0.008,0.99,0.992],"b_o_clock":[0.016,0.007,0.984,0.993],"b_o_cuerack":[0.011,0.008,0.989,0.992],"b_o_desk":[0.008,0.008,0.992,0.992],"b_o_fireplace":[0.008,0.009,0.992,0.991],"b_o_painting":[0.009,0.007,0.991,0.993],"b_o_piano":[0.008,0.008,0.992,0.992],"b_o_plant":[0.008,0.008,0.992,0.992],"b_o_rose":[0.009,0.008,0.991,0.992],"b_o_rug":[0.008,0.008,0.992,0.992],"b_o_rug2":[0.003,0.012,0.997,0.988],"b_o_statue":[0.015,0.008,0.985,0.992],"b_o_stove":[0.007,0.007,0.993,0.993],"b_o_table":[0.007,0.006,0.993,0.994],"b_o_table2":[0.003,0.008,0.997,0.992],"b_o_xtree":[0.014,0.01,0.982,0.99]};
    // OBB-END
    /**
     * Loại đồ với biển tên phòng (anh 03/12 "cho biển đè lên mép THẢM và đồ thấp / phẳng để nằm giữa đoạn tường, không che phần
     * chính của đồ đặc trưng"): 'rug' thảm (che <= 50 % hộp), 'low' bàn / bàn dài / bàn bi-a / tủ thấp (<= 30 %), còn lại 'keep'
     * (ghế, tượng, đồng hồ, giường, cây...: chỉ được đè dải CHÂN <= 18 % chiều cao hoặc mép bên <= 12 % bề ngang, tổng <= 15 %).
     */
    var OBJ_KIND = { b_o_rug: 'rug', b_o_rug2: 'rug', b_o_table: 'low', b_o_table2: 'low', b_o_desk: 'low', b_o_billiard2: 'low', b_o_cabinet: 'low' };
    /** Biển che hộp đồ T (có T.k) phần giao [x0, y0, x1, y1] (y lên) có được phép không (luật OBJ_KIND). */
    function objCoverOk(T, x0, y0, x1, y1) {
        var w = T[2] - T[0], h = T[3] - T[1], ox = Math.min(x1, T[2]) - Math.max(x0, T[0]), oy = Math.min(y1, T[3]) - Math.max(y0, T[1]);
        if (ox <= 1 || oy <= 1) return true;
        var f = ox * oy / Math.max(1, w * h);
        if (T.k === 'rug') return f <= 0.5;
        if (T.k === 'low') return f <= 0.3;
        if (f > (T.rot ? 0.12 : 0.15)) return false;
        if (ox <= 0.12 * w || (T.rot && oy <= 0.12 * h)) return true;
        return !T.rot && Math.min(y1, T[3]) <= T[1] + 0.18 * h;
    }
    function objPiece(t, two, room, i) {
        if (two) return t === 'bed' ? 'b_o_bed2' : t === 'table' ? 'b_o_table2' : t === 'rug' ? 'b_o_rug2' : t === 'billiard' ? 'b_o_billiard2' : 'b_o_' + t;
        if (t === 'table') return room === 'Study' || room === 'Library' ? 'b_o_desk' : 'b_o_table';
        if (t === 'plant' && MNArt.skin === 'xmas') return 'b_o_xtree';     // S6: cây thông + quà thay chậu cây
        if (t === 'plant') return room === 'Garden' || (i % 2) ? 'b_o_rose' : 'b_o_plant';
        if (t === 'bed') return 'b_o_bed2';
        return 'b_o_' + t;
    }

    /**
     * Đặt đồ vật của bàn P vào parent: pos(i) -> {x, y} tâm ô, c = cạnh ô; nhóm 2 ô = một mảnh dài giữa 2 ô (dọc thì xoay 90).
     * Đồ to như t6: vừa 0,9 ô (đồ cao như đồng hồ / tượng / giá sách vừa theo chiều cao).
     */
    function objects(P, parent, z, pos, c, keep, out) {
        var n = P.n, seen = {}, i, k;
        for (i = 0; i < n * n; i++) {
            var t = P.obj[i];
            if (!t) continue;
            var g = P.grp[i], j = -1;
            if (g >= 0) {
                if (seen[g]) continue;
                seen[g] = 1;
                for (k = i + 1; k < n * n; k++) if (P.grp[k] === g) { j = k; break; }
            }
            if (keep && !keep(i) && (j < 0 || !keep(j))) continue;
            var a = pos(i), sp, cs, room = P.rooms[P.roomOf[i]].name;
            if (j >= 0) {
                var b = pos(j), horiz = Math.floor(i / n) === Math.floor(j / n);
                sp = sprite(objPiece(t, true, room, i));
                cs = sp.getContentSize();
                sp.setScale(Math.min(c * 1.9 / cs.width, c * 0.9 / cs.height));
                sp.setPosition((a.x + b.x) / 2, (a.y + b.y) / 2);
                if (!horiz) sp.setRotation(90);
            } else {
                sp = sprite(objPiece(t, false, room, i));
                cs = sp.getContentSize();
                sp.setScale(Math.min(c * 0.9 / cs.width, c * 0.92 / cs.height));
                sp.setPosition(a.x, a.y);
            }
            parent.addChild(sp, z);
            if (out) {   // hộp ĐẶC của đồ trên bàn (đồ xoay 90 độ thuận: trên ảnh -> phải) - biển tên phòng né theo loại (OBJ_KIND)
                var ow = cs.width * sp.getScaleX(), oh = cs.height * sp.getScaleY(), nm = local(objPiece(t, j >= 0, room, i)), f = OBB[nm] || [0, 0, 1, 1];
                var px = sp.getPositionX(), py = sp.getPositionY(), rot = j >= 0 && !horiz, T;
                if (!rot) T = [px - ow / 2 + f[0] * ow, py + oh / 2 - f[3] * oh, px - ow / 2 + f[2] * ow, py + oh / 2 - f[1] * oh];
                else T = [px + (0.5 - f[3]) * oh, py + (0.5 - f[2]) * ow, px + (0.5 - f[1]) * oh, py + (0.5 - f[0]) * ow];
                T.k = OBJ_KIND[nm] || 'keep'; T.rot = rot; T.nm = nm;
                out.push(T);
            }
        }
    }

    /** Huy hiệu tròn người trên bàn (tools/mn/cut_avatar.py: mặt cắt từ chân dung vuông + vòng Codex màu theo người). */
    function avatar(ch) { return 'b_av_' + portrait(ch).slice(2); }

    /** Chân dung VUÔNG to (thẻ nghi phạm t6). */
    function square(ch) { return 'b_' + portrait(ch); }

    // màu người theo chữ cái (mẫu t6 tên trên thẻ) - dùng chung cho tên + tag góc chân dung
    var WHO_COL = { A: [150, 20, 165], B: [62, 92, 48], C: [20, 74, 182], D: [138, 80, 8], E: [182, 18, 18], F: [0, 120, 120],
                    G: [200, 90, 0], H: [180, 30, 110], V: [92, 24, 150] };
    function whoCol(L) { var c = WHO_COL[L] || [60, 40, 80]; return cc.color(c[0], c[1], c[2]); }
    /** Tag chữ cái ở góc chân dung (anh 30/11, khác t6 có chủ đích): huy hiệu tròn Codex vành màu người (b_tag_<L>) + chữ Black cùng màu. */
    function tag(L, sz) {
        var n = new cc.Node();
        n.setContentSize(cc.size(sz, sz));
        n.setAnchorPoint(0.5, 0.5);
        n.setCascadeOpacityEnabled(true);
        var b = sprite('b_tag_' + (WHO_COL[L] ? L : 'V'), sz);
        b.setPosition(sz / 2, sz / 2);
        n.addChild(b, 0);
        var lb = label(L, Math.round(sz * 0.5), whoCol(L), { font: 'black' });
        lb.setPosition(sz / 2, sz / 2 + sz * 0.01);
        n.addChild(lb, 1);
        return n;
    }

    function portrait(ch) {
        if (ch.pic) return 'p_' + ch.pic;          // nạn nhân vụ lẻ (12/12, tools/mn/story-cast.js): chân dung người đó, thẻ vẫn chữ V
        var base = 'p_' + ch.L;
        var cast = MNData.CAST[ch.L], gi = 0;
        for (var i = 0; i < cast.length; i++) if (cast[i].name === ch.name) gi = i;
        return base + gi;
    }

    /**
     * Nạp trước ảnh (cc.textureCache.addImageAsync) theo res/ManorMysteries/preload.json (tools/mn/scene-test.js preloadlist ghi:
     * nhóm 'lobby' = ảnh sảnh, 'game' = ảnh bàn + popup dùng thật). Chỉ lấy bản đúng ngôn ngữ (mảnh chữ vẽ sẵn _vi).
     * o: { par: số ảnh nạp song song (mặc định 2), gap: giây nghỉ giữa 2 ảnh (nạp nền khỏi giật), host: node chạy hẹn giờ,
     *      progress(done, total), done(total, ms) }. Trả { cancel() }. Không có addImageAsync / danh sách (harness) -> done ngay.
     * Bẫy JSB: callback có thể về sau khi màn đã gỡ -> cờ dead, không đụng node nào trong callback ngoài đếm.
     */
    var _plist = null;
    function preloadList(group) {
        if (!_plist) {
            _plist = {};
            try {
                var t = typeof jsb !== 'undefined' && jsb.fileUtils ? jsb.fileUtils.getStringFromFile('res/ManorMysteries/preload.json') : '';
                if (t) _plist = JSON.parse(t);
            } catch (e) { _plist = {}; }
        }
        var src = _plist[group] || [], out = [];
        for (var i = 0; i < src.length; i++) {
            var n = src[i];
            if (/_vi$/.test(n)) continue;      // không còn ảnh _vi (anh 03/12); preload cũ có thì bỏ
            out.push(path(n));
        }
        return out;
    }
    function preload(group, o) {
        o = o || {};
        var list = preloadList(group), total = list.length, done = 0, next = 0, dead = false, t0 = Date.now();
        var tc = cc.textureCache, par = o.par || 2;
        var finish = function () { if (!dead && o.done) { dead = true; o.done(total, Date.now() - t0); } };
        if (!total || !tc || typeof tc.addImageAsync !== 'function') { finish(); return { cancel: function () { dead = true; } }; }
        var one = function () {
            if (dead || next >= total) return;
            var f = list[next++], fired = false;
            var cb = function () {
                if (fired) return;
                fired = true;
                done++;
                if (dead) return;
                if (o.progress) o.progress(done, total);
                if (done >= total) { finish(); return; }
                if (o.gap && o.host) MNDiag.later(o.host, o.gap, one); else one();
            };
            try {
                if (tc.getTextureForKey && tc.getTextureForKey(f)) { cb(); return; }     // đã có trong cache
                // file chưa có (nhóm chương chưa tải, 12/12): addImageAsync của JSB im lặng không gọi lại -> bỏ qua, không treo
                if (typeof jsb !== 'undefined' && jsb.fileUtils && !jsb.fileUtils.isFileExist(f)) { cb(); return; }
                tc.addImageAsync(f, cb, null);
            } catch (e) { cb(); }
        };
        for (var k = 0; k < par; k++) one();
        return { cancel: function () { dead = true; } };
    }

    /** Mọi ảnh nhóm đã có trong cache (mở lại game trong phiên)? Không có danh sách / cache API (harness) -> true. */
    function preloadCached(group) {
        var list = preloadList(group), tc = cc.textureCache;
        if (!list.length || !tc || typeof tc.getTextureForKey !== 'function' || typeof tc.addImageAsync !== 'function') return true;
        for (var i = 0; i < list.length; i++) { try { if (!tc.getTextureForKey(list[i])) return false; } catch (e) { return false; } }
        return true;
    }

    function unload() {
        try {
            if (cc.textureCache && cc.textureCache.removeTextureForKey) {
                /* để cache portal tự dọn; mảnh nhỏ, nạp lại nhanh */
            }
        } catch (e) { /* bỏ qua */ }
    }

    /**
     * Vào game: ảnh trên đĩa đổi (CDN đẩy bản mới, cùng tên file) mà texture cũ còn trong cache của app (portal sống qua nhiều
     * lần mở game) -> gỡ hết texture của game để nạp lại (anh 01/12 thấy 2 Hale: t_head cũ trong cache). Dấu = cỡ từng file
     * trong preload.json "all" (mọi ảnh ui), so với dấu lần trước (localStorage). Không đổi -> giữ cache (mở lại nhanh).
     * Không có getFileSize -> luôn gỡ (đúng hơn nhanh). Trả { changed, n gỡ, ms }.
     */
    function cacheCheck() {
        var t0 = Date.now(), all, i, h = 0, h2 = 0, n = 0, fu = typeof jsb !== 'undefined' ? jsb.fileUtils : null, tc = cc.textureCache;
        preloadList('all');
        all = (_plist && _plist.all) || [];
        var can = fu && typeof fu.getFileSize === 'function';
        if (can) for (i = 0; i < all.length; i++) {
            var z = 0;
            try { z = fu.getFileSize(path(all[i])) || 0; } catch (e) { z = -1; }
            h = (h + z) % 2147483647;
            h2 = (h2 + z * (i + 1)) % 2147483647;
        }
        var stamp = can ? all.length + ':' + h + ':' + h2 : '', old = '';
        try { old = cc.sys.localStorage.getItem('mn_tex_stamp') || ''; } catch (e) { old = ''; }
        var changed = !can || stamp !== old;
        if (changed && tc && tc.removeTextureForKey) {
            for (i = 0; i < all.length; i++) {
                try { if (!tc.getTextureForKey || tc.getTextureForKey(path(all[i]))) { tc.removeTextureForKey(path(all[i])); n++; } } catch (e) { /* bỏ qua */ }
            }
            try { if (can) cc.sys.localStorage.setItem('mn_tex_stamp', stamp); } catch (e) { /* bỏ qua */ }
        }
        return { changed: changed, n: n, ms: Date.now() - t0, files: all.length };
    }

    return { OBJ_KIND: OBJ_KIND, objCoverOk: objCoverOk, C: C, FONT: FONT, VI_ART: VI_ART, local: local, path: path, has: has, sprite: sprite, headTall: headTall, size: size, w: w, h: h, label: label, fit: fit,
             safeTop: safeTop, stage: stage, floorOf: floorOf, objPiece: objPiece, objects: objects, portrait: portrait, square: square, avatar: avatar, tag: tag, whoCol: whoCol, rich: rich, richMeasure: richMeasure, unload: unload, cacheCheck: cacheCheck, preload: preload, preloadCached: preloadCached, preloadList: preloadList,
             q: function () { return Q; } };
})();
