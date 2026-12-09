// FILE: src/jsGames/Meowdoku/MDText.js
/**
 * MDText — chữ kiểu Label / RichTextLabel của Godot 4 bằng ccui.Text (FreeType) với Roboto tĩnh (tools/md_fonts.py).
 *
 * Đo chữ: bảng advance hmtx (MDFontData) — FreeType của cocos đặt glyph theo advance đã làm tròn tới px ở cỡ dựng,
 * không kerning; đo trước được nên xuống dòng / căn lề / ellipsis tính xong mới dựng node. Chiều cao dòng = ascender +
 * descender của FreeType ở cỡ đó (làm tròn lên / xuống px như FT_Request_Size) — Godot cũng đọc FreeType nên cùng số.
 * Chữ lớn hơn CAP px dựng ở CAP rồi phóng node (trang atlas font cocos 512 x 512, glyph cao hơn trang là ghi tràn heap,
 * SIGSEGV GLThread — bài học Monster Catch / Battle Match). Viền = 8 bản chữ lệch quanh (16 khi bán kính > 3 px), bóng =
 * 1 bản lệch: enableOutline / enableShadow của cocos không ổn định giữa các máy.
 *
 * Kiểu một đoạn (seg): {t, w (độ đậm 400..800), fs (px), c ([r,g,b,a] 0..1), ol (bán kính viền px), olc, sh: {c, x, y},
 * sg (giãn glyph px), ss (giãn dấu cách px)}. Đoạn ảnh ([img] của RichTextLabel, MDLayout.parseBB): {t: U+FFFC, img (đường
 * dẫn MDArt), iw, ih} — một token không ngắt, rộng iw; căn INLINE_ALIGNMENT_CENTER như TextServer._realign: tâm ảnh ở
 * (descent - ascent) / 2 dưới chân chữ (ascent / descent của phần CHỮ trên dòng), dòng nới ascent / descent để chứa ảnh.
 */
var MDText = (function () {
    var CAP = 300;
    var F = typeof MDFontData !== 'undefined' ? MDFontData : null;
    var _idx = null;
    function idx() {
        if (_idx) return _idx;
        _idx = {};
        if (F) for (var i = 0; i < F.chars.length; i++) _idx[F.chars.charCodeAt(i)] = i;
        return _idx;
    }
    function wkey(w) {
        w = w || 400;
        // PANDOKU: 900 = Nunito Black (giao diện D), 950 = Fredoka hẹp đậm (trang thắng / thua mockup A); bảng adv do
        // tools/md_panda.py fonts thêm
        return w < 450 ? '400' : w < 550 ? '500' : w < 650 ? '600' : w < 750 ? '700' : w < 850 ? '800' : w < 925 ? '900' : '950';
    }
    /** Cỡ dựng (nguyên, <= CAP) và tỉ lệ phóng cho cỡ fs. */
    function buildSize(fs) {
        var f = Math.max(1, fs || 16);
        var b = Math.min(Math.ceil(f - 0.001), CAP);
        return [b, f / b];
    }
    /** Chiều cao dòng (px) ở cỡ fs: ceil(asc) + ceil(desc) ở cỡ dựng, nhân tỉ lệ. */
    function lineH(fs) {
        var bs = buildSize(fs), b = bs[0], up = F ? F.upem : 2048;
        var a = Math.ceil((F ? F.asc : 1900) * b / up - 1e-6), d = Math.ceil((F ? F.desc : 500) * b / up - 1e-6);
        return (a + d) * bs[1];
    }
    function ascent(fs) {
        var bs = buildSize(fs), up = F ? F.upem : 2048;
        return Math.ceil((F ? F.asc : 1900) * bs[0] / up - 1e-6) * bs[1];
    }
    /** Bề ngang chuỗi (px) ở cỡ fs, độ đậm w; sg / ss: giãn glyph / dấu cách (px). */
    function width(s, w, fs, sg, ss) {
        if (!s) return 0;
        var bs = buildSize(fs), b = bs[0], up = F ? F.upem : 2048, adv = F ? F.adv[wkey(w)] : null, ix = idx();
        var tot = 0;
        for (var i = 0; i < s.length; i++) {
            var c = s.charCodeAt(i), k = ix[c];
            var a = adv && k !== undefined ? adv[k] : 1100;
            tot += Math.round(a * b / up);
        }
        tot *= bs[1];
        if (sg) tot += sg * s.length;
        if (ss) for (var j = 0; j < s.length; j++) if (s.charCodeAt(j) === 32) tot += ss;
        return tot;
    }
    function segW(g) { return g.img ? g.iw || 0 : width(g.t, g.w, g.fs, g.sg, g.ss); }

    /**
     * Xuống dòng một đoạn văn (mảng seg cùng đoạn, không chứa "\n") theo bề ngang maxW. mode: 0 không ngắt, 1 ngắt bất
     * kỳ ký tự, 2 ngắt theo từ, 3 từ "thông minh" (từ dài hơn dòng thì ngắt giữa từ). Trả mảng dòng, mỗi dòng mảng seg.
     */
    function wrapPara(segs, maxW, mode) {
        if (!mode || !(maxW > 0)) return [segs];
        // tách thành token: [seg mẫu, chữ] với dấu cách là token riêng
        var toks = [];
        segs.forEach(function (g) {
            if (g.img) { toks.push({ g: g, t: g.t }); return; }         // ảnh: một token nguyên
            var re = mode === 1 ? /[\s\S]/g : /( +|[^ ]+)/g, m;
            while ((m = re.exec(g.t)) !== null) toks.push({ g: g, t: m[0] });
        });
        var lines = [], cur = [], curW = 0;
        function push(g, t) {
            var last = cur.length ? cur[cur.length - 1] : null;
            if (last && last.g === g) last.t += t; else cur.push({ g: g, t: t });
        }
        function flush() {
            // bỏ dấu cách cuối dòng (Godot không tính vào bề ngang dòng)
            while (cur.length && /^ +$/.test(cur[cur.length - 1].t)) cur.pop();
            if (cur.length) { var l = cur[cur.length - 1]; l.t = l.t.replace(/ +$/, ''); }
            lines.push(cur.map(function (x) { return clone(x.g, x.t); }));
            cur = []; curW = 0;
        }
        for (var i = 0; i < toks.length; i++) {
            var tk = toks[i], tw = tk.g.img ? segW(tk.g) : width(tk.t, tk.g.w, tk.g.fs, tk.g.sg, tk.g.ss), sp = /^ +$/.test(tk.t);
            if (sp) {
                if (!cur.length) continue;                    // dấu cách đầu dòng bỏ
                push(tk.g, tk.t); curW += tw; continue;
            }
            if (curW + tw > maxW + 0.01 && cur.length) flush();
            if (!tk.g.img && tw > maxW + 0.01 && (mode === 1 || mode === 3)) {
                // từ dài hơn cả dòng: ngắt theo ký tự
                for (var j = 0; j < tk.t.length; j++) {
                    var ch = tk.t.charAt(j), cw = width(ch, tk.g.w, tk.g.fs, tk.g.sg, tk.g.ss);
                    if (curW + cw > maxW + 0.01 && cur.length) flush();
                    push(tk.g, ch); curW += cw;
                }
                continue;
            }
            push(tk.g, tk.t); curW += tw;
        }
        if (cur.length || !lines.length) flush();
        return lines;
    }
    function clone(g, t) {
        var o = {};
        for (var k in g) if (g.hasOwnProperty(k)) o[k] = g[k];
        o.t = t;
        return o;
    }
    /** Mảng seg (có thể chứa "\n") -> mảng đoạn (mỗi đoạn mảng seg). */
    function paras(segs) {
        var out = [[]];
        segs.forEach(function (g) {
            var parts = String(g.t).split('\n');
            for (var i = 0; i < parts.length; i++) {
                if (i > 0) out.push([]);
                if (parts[i].length) out[out.length - 1].push(clone(g, parts[i]));
            }
        });
        return out;
    }
    function lineWidth(line) {
        var t = 0;
        for (var i = 0; i < line.length; i++) t += segW(line[i]);
        return t;
    }
    function descent(fs) { return lineH(fs) - ascent(fs); }
    /**
     * Thước dòng: a / d = ascent / descent cả dòng (đã nới cho ảnh), ta / td = của riêng phần chữ (dòng không có chữ: cỡ
     * mặc định). Chân chữ cách đáy dòng d.
     */
    function lineMetrics(line, fsDefault) {
        var a = 0, d = 0, any = false, i, g;
        for (i = 0; i < line.length; i++) {
            g = line[i];
            if (g.img) continue;
            any = true;
            a = Math.max(a, ascent(g.fs));
            d = Math.max(d, descent(g.fs));
        }
        if (!any) { a = ascent(fsDefault || 16); d = descent(fsDefault || 16); }
        var ta = a, td = d;
        for (i = 0; i < line.length; i++) {
            g = line[i];
            if (!g.img) continue;
            var top = (td - ta) / 2 - (g.ih || 0) / 2;                 // y xuống, tính từ chân chữ
            a = Math.max(a, -top);
            d = Math.max(d, top + (g.ih || 0));
        }
        return { a: a, d: d, h: a + d, ta: ta, td: td };
    }
    /** Cắt dòng cho vừa maxW, thêm "…" (text_overrun_behavior ellipsis). */
    function ellipsize(line, maxW) {
        if (lineWidth(line) <= maxW + 0.01 || !line.length) return line;
        var out = line.map(function (g) { return clone(g, g.t); });
        var last = out[out.length - 1];
        var ell = '…';
        while (out.length) {
            last = out[out.length - 1];
            if (!last.t.length || last.img) { out.pop(); continue; }
            last.t = last.t.substring(0, last.t.length - 1);
            var test = out.slice(0, -1).concat([clone(last, last.t + ell)]);
            if (lineWidth(test) <= maxW + 0.01) return test;
        }
        return [clone(line[0], ell)];
    }

    // ------------------------------------------------------------------ dựng node

    function col(c) {
        c = c || [1, 1, 1, 1];
        function u(x) { x = Math.round(x * 255); return x < 0 ? 0 : x > 255 ? 255 : x; }
        return cc.color(u(c[0]), u(c[1]), u(c[2]), u(c[3] === undefined ? 1 : c[3]));
    }
    function offsets(r) {
        var n = r > 3 ? 16 : 8, out = [];
        for (var i = 0; i < n; i++) {
            var a = i * Math.PI * 2 / n;
            out.push([Math.cos(a) * r, Math.sin(a) * r]);
        }
        return out;
    }
    function rawLabel(t, g) {
        var bs = buildSize(g.fs);
        var lb = new ccui.Text(t, MDArt.font(g.w), bs[0]);
        if (bs[1] !== 1) lb.setScale(bs[1]);
        lb.setAnchorPoint(0, 0);
        if (g.sg) {
            try { var vr = lb.getVirtualRenderer(); if (vr && vr.setAdditionalKerning) vr.setAdditionalKerning(g.sg / bs[1]); }
            catch (e) { /* bản không có kerning thêm */ }
        }
        return lb;
    }
    /**
     * PANDOKU lag: lớp viền (hoặc bóng có viền) = MỘT nhãn có viền thật của cocos (Label::enableOutline, FT_Stroker bán
     * kính ol như Godot) thay cho 16 bản chữ lệch; viền / chữ trắng, màu lớp là màu node. Nhãn có viền nới hộp mỗi phía ->
     * lệch đo một lần mỗi (cỡ dựng, viền, độ đậm, giãn chữ); viền làm đổi bước chữ (hộp 'HH' nới khác 'H') -> null (cách cũ).
     */
    var _olShift = {};
    function outlined(t, g, c, r) {
        var bs = buildSize(g.fs), o = Math.max(1, Math.round(r / bs[1]));
        var key = bs[0] + ':' + o + ':' + (g.w || 400) + ':' + (g.sg || 0);
        var sh = _olShift[key];
        if (sh === undefined) {
            sh = null;
            var a = rawLabel('H', g), z = rawLabel('H', g), a2 = rawLabel('HH', g), z2 = rawLabel('HH', g);
            if (typeof z.enableOutline === 'function') {
                z.enableOutline(cc.color(255, 255, 255, 255), o);
                z2.enableOutline(cc.color(255, 255, 255, 255), o);
                var dw = z.getContentSize().width - a.getContentSize().width;
                var dh = z.getContentSize().height - a.getContentSize().height;
                var dw2 = z2.getContentSize().width - a2.getContentSize().width;
                if (Math.abs(dw2 - dw) < 0.5) sh = [dw / 2 * bs[1], dh / 2 * bs[1]];
            }
            _olShift[key] = sh;
        }
        if (!sh) return null;
        var lb = rawLabel(t, g);
        lb.enableOutline(cc.color(255, 255, 255, 255), o);
        lb.setColor(col(c));
        lb.setOpacity(Math.round((c[3] === undefined ? 1 : c[3]) * 255));
        lb._mdOl = sh;
        return lb;
    }
    /**
     * Một đoạn chữ -> node (gốc ở đáy-trái hộp dòng của đoạn, hộp cao lineH(fs)). Có viền / bóng thì là node cha chứa
     * các bản lệch + bản chính.
     */
    function segNode(g) {
        var c = g.c || [1, 1, 1, 1];
        var main = rawLabel(g.t, g);
        main.setColor(col(c));
        main.setOpacity(Math.round((c[3] === undefined ? 1 : c[3]) * 255));
        if (!(g.ol > 0) && !(g.sh && g.sh.c && g.sh.c[3] > 0)) return main;
        var box = new cc.Node();
        box.setCascadeOpacityEnabled(true);
        box.setCascadeColorEnabled(true);
        var so = g.sh && g.sh.c && g.sh.c[3] > 0 && g.ol > 0 ? outlined(g.t, g, g.sh.c, g.ol) : null;
        if (so) {
            so.setPosition((g.sh.x || 0) - so._mdOl[0], -(g.sh.y || 0) - so._mdOl[1]);
            box.addChild(so, 0);
        } else if (g.sh && g.sh.c && g.sh.c[3] > 0) {
            var sl = rawLabel(g.t, g);
            sl.setColor(col(g.sh.c));
            sl.setOpacity(Math.round(g.sh.c[3] * 255));
            sl.setPosition(g.sh.x || 0, -(g.sh.y || 0));
            box.addChild(sl, 0);
            if (g.ol > 0) {
                offsets(g.ol).forEach(function (o) {
                    var s2 = rawLabel(g.t, g);
                    s2.setColor(col(g.sh.c));
                    s2.setOpacity(Math.round(g.sh.c[3] * 255));
                    s2.setPosition((g.sh.x || 0) + o[0], -(g.sh.y || 0) + o[1]);
                    box.addChild(s2, 0);
                });
            }
        }
        var ow = g.ol > 0 ? outlined(g.t, g, g.olc || [0, 0, 0, 1], g.ol) : null;
        if (ow) {
            ow.setPosition(-ow._mdOl[0], -ow._mdOl[1]);
            box.addChild(ow, 1);
        } else if (g.ol > 0) {
            var oc = g.olc || [0, 0, 0, 1];
            offsets(g.ol).forEach(function (o) {
                var l = rawLabel(g.t, g);
                l.setColor(col(oc));
                l.setOpacity(Math.round((oc[3] === undefined ? 1 : oc[3]) * 255));
                l.setPosition(o[0], o[1]);
                box.addChild(l, 1);
            });
        }
        box.addChild(main, 2);
        return box;
    }

    /**
     * Khối chữ trong hộp (w, h) theo luật Label Godot: spec = {segs, wrap (0..3), ha (0 trái 1 giữa 2 phải 3 đều), va (0
     * trên 1 giữa 2 dưới 3 đều), ls (line_spacing px), ell (true = cắt "…" dòng tràn), maxLines, ratio (visible_ratio),
     * fsDefault}. Trả {node, w, h (kích thước chữ thực), lines}. Node gốc tại đáy-trái hộp (toạ độ cocos, y lên).
     */
    function layout(spec, boxW) {
        var ps = paras(spec.segs), lines = [];
        ps.forEach(function (p) {
            var ls2 = wrapPara(p, boxW, spec.wrap || 0);
            for (var i = 0; i < ls2.length; i++) lines.push(ls2[i]);
        });
        if (spec.maxLines > 0 && lines.length > spec.maxLines) lines = lines.slice(0, spec.maxLines);
        if (spec.ell && boxW > 0) lines = lines.map(function (l) { return ellipsize(l, boxW); });
        var ls = spec.ls === undefined ? 3 : spec.ls;
        var w = 0, h = 0, info = [];
        for (var i = 0; i < lines.length; i++) {
            var lw = lineWidth(lines[i]), lm = lineMetrics(lines[i], spec.fsDefault);
            info.push({ w: lw, h: lm.h, d: lm.d, ta: lm.ta, td: lm.td });
            w = Math.max(w, lw);
            h += lm.h + (i ? ls : 0);
        }
        return { lines: lines, info: info, w: w, h: h, ls: ls };
    }
    /** Chỗ đặt từng đoạn của block (không dựng node): [{g, x, y, img}] theo đúng thứ tự addChild của block. */
    function plan(spec, boxW, boxH) {
        var L = layout(spec, boxW), items = [];
        var va = spec.va || 0, ha = spec.ha || 0;
        var top;                                   // y (cocos, từ đáy hộp) của mép trên dòng đầu
        if (va === 1) top = boxH - (boxH - L.h) / 2;
        else if (va === 2) top = L.h;
        else top = boxH;
        // visible_ratio / visible_characters: cắt số ký tự hiện (đếm trên mọi dòng)
        var budget = spec.visChars >= 0 ? spec.visChars : Infinity;
        if (spec.ratio !== undefined && spec.ratio < 1) {
            var total = 0;
            L.lines.forEach(function (l) { l.forEach(function (g) { total += g.t.length; }); });
            budget = Math.floor(total * Math.max(0, spec.ratio));
        }
        var y = top;
        for (var i = 0; i < L.lines.length; i++) {
            var li = L.info[i], line = L.lines[i];
            var x = ha === 1 ? (boxW - li.w) / 2 : ha === 2 ? boxW - li.w : 0;
            var lineBottom = y - li.h;
            for (var j = 0; j < line.length && budget > 0; j++) {
                var g = line[j], t = g.t;
                if (g.img) {
                    budget -= 1;
                    // tâm ảnh cao hơn chân chữ (ta - td) / 2; luôn thêm một node (MDTextFit.mapRuns đếm con theo đoạn)
                    items.push({ g: g, x: x, y: lineBottom + li.d + (li.ta - li.td) / 2 - g.ih / 2, img: true });
                    x += segW(g);
                    continue;
                }
                if (t.length > budget) t = t.substring(0, budget);
                budget -= t.length;
                var gw = segW(g);
                // mọi đoạn chung đường chân chữ của dòng (cách đáy dòng li.d)
                if (t.replace(/ /g, '').length) items.push({ g: clone(g, t), x: x, y: lineBottom + li.d - descent(g.fs), img: false });
                x += gw;
            }
            y = lineBottom - L.ls;
        }
        return { L: L, items: items };
    }
    /** Khoá kiểu của đoạn (mọi trường trừ chữ): cùng khoá thì nhãn cũ đổi chữ được bằng setString. */
    function styleKey(g) {
        var o = {};
        for (var k in g) if (g.hasOwnProperty(k) && k !== 't') o[k] = g[k];
        return JSON.stringify(o);
    }
    function block(spec, boxW, boxH) {
        var pl = plan(spec, boxW, boxH), it = pl.items, segs = [];
        var root = new cc.Node();
        root.setCascadeOpacityEnabled(true);
        root.setCascadeColorEnabled(true);
        for (var i = 0; i < it.length; i++) {
            var n = it[i].img ? imgNode(it[i].g) : segNode(it[i].g);
            n.setPosition(it[i].x, it[i].y);
            root.addChild(n);
            segs.push({ n: n, k: it[i].img ? null : styleKey(it[i].g) });
        }
        root._md = pl.L;
        root._mdSegs = segs;
        return root;
    }
    /** setString cho nhãn của một đoạn (nhãn trơn, hoặc node hộp chứa bản bóng / viền / chính). */
    function setSegText(n, t) {
        if (typeof n.setString === 'function') { n.setString(t); return; }
        var kids = n.getChildren ? n.getChildren() : [];
        for (var i = 0; i < kids.length; i++) if (typeof kids[i].setString === 'function') kids[i].setString(t);
    }
    /**
     * PANDOKU lag (05/11): chữ đổi mà số đoạn + kiểu từng đoạn giữ nguyên (điểm chạy số, đồng hồ, chữ combo) -> đổi chữ /
     * chỗ trên chính các nhãn cũ thay vì dựng block mới (mỗi block mới = nhãn TTF + node JSB mới, nhãn cũ bỏ cho GC —
     * hàng trăm node mỗi lần đặt gấu). Không khớp (thêm / bớt đoạn, đổi màu, cỡ, ảnh) -> false, gọi block() như cũ.
     */
    function reblock(root, spec, boxW, boxH) {
        var segs = root && root._mdSegs;
        if (!segs) return false;
        var pl = plan(spec, boxW, boxH), it = pl.items, i;
        if (it.length !== segs.length) return false;
        for (i = 0; i < it.length; i++) if (it[i].img || segs[i].k === null || styleKey(it[i].g) !== segs[i].k) return false;
        for (i = 0; i < it.length; i++) {
            setSegText(segs[i].n, it[i].g.t);
            segs[i].n.setPosition(it[i].x, it[i].y);
        }
        root._md = pl.L;
        return true;
    }
    /** Ảnh của đoạn [img]: sprite cỡ iw x ih, gốc đáy-trái (node rỗng nếu thiếu file). */
    function imgNode(g) {
        var fr = typeof MDArt !== 'undefined' ? MDArt.frame(g.img) : null;
        if (!fr) return new cc.Node();
        var s = new cc.Sprite(fr), r = fr.getOriginalSize ? fr.getOriginalSize() : fr.getRect();
        s.setAnchorPoint(0, 0);
        s.setScaleX((g.iw || 0) / (r.width || 1));
        s.setScaleY((g.ih || 0) / (r.height || 1));
        return s;
    }

    return {
        CAP: CAP,
        lineH: lineH, ascent: ascent, width: width, layout: layout, block: block, reblock: reblock, segNode: segNode,
        buildSize: buildSize,
        wrapPara: wrapPara, col: col
    };
})();
