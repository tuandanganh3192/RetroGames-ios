// FILE: src/jsGames/ManorMysteries/MNPopups.js
/**
 * Popup Manor Mysteries (mockup s3c CASE SOLVED, s5c NOT QUITE + thẻ gợi ý, s4c HOW TO PLAY đã duyệt 30/11). Toạ độ trong
 * khung popup = toạ độ thiết kế 1080 x 1920 của mockup đổi về tâm khung (y = tâmMockup - yMockup); khung thu `fit` khi màn thấp.
 *
 *   MNPopups.solved(board, {coins: khiên thưởng, first, stars});  MNPopups.wrong(board, ok, res);  MNPopups.hintCard(board, text)
 *   MNPopups.tutorial(owner, onDone);  MNPopups.settings(owner, inBoard);  MNPopups.toast(owner, text)
 */
var MNPopups = (function () {
    var C = MNArt.C;

    /** Hàng chân dung (kết quả, kit t6): chân dung VUÔNG trong khung vàng c_pframe + tag chữ cái góc dưới trái + tên;
     *  marks[i] true / false = dấu đúng / sai góc trên phải (undefined = không). Tâm hàng (cx, y), bước pitch. */
    function portraitRow(parent, P, cx, y, pitch, marks, z) {
        var n = P.chars.length, d = pitch * 0.84, out = [];
        for (var i = 0; i < n; i++) {
            var x = cx + (i - (n - 1) / 2) * pitch, ch = P.chars[i];
            var po = MNArt.sprite(MNArt.square(ch), d * 0.84);
            po.setPosition(x, y - d * 0.03);
            parent.addChild(po, z);
            var fr = MNArt.sprite('c_pframe', d);
            fr.setPosition(x, y);
            parent.addChild(fr, z + 1);
            var tg = MNArt.tag(ch.L, d * 0.34);
            tg.setPosition(x - d * 0.33, y - d * 0.36);
            parent.addChild(tg, z + 2);
            var cn = MNText.who(ch.name), parts = cn.split(' '), str = parts.length > 1 && cn.length > 9 ? parts[0] + '\n' + parts.slice(1).join(' ') : cn;
            var nl = MNArt.label(str, d * 0.2, C.cream, { font: 'round' });
            MNArt.fit(nl, pitch * 0.94, d * 0.46);
            nl.setPosition(x, y - d * 0.7);
            parent.addChild(nl, z + 2);
            var group = [po, fr, tg, nl];
            if (marks && marks[i] !== undefined) {
                var mk = MNArt.sprite(marks[i] ? 'c_tick' : 'c_cross', d * 0.36);
                mk.setPosition(x + d * 0.36, y + d * 0.34);
                parent.addChild(mk, z + 3);
                group.push(mk);
            }
            out.push(group);
        }
        return out;
    }

    function revealRow(groups, delay) {
        for (var i = 0; i < groups.length; i++) for (var k = 0; k < groups[i].length; k++) MNUi.Fx.popIn(groups[i][k], delay + i * 0.08);
    }

    // ---------------------------------------------------------------- canh tiêu đề vào GIỮA LÒNG bảng tên (anh 03/12)
    // lòng bảng tên đo theo từng cột ảnh (tools/mn/slot_table.py): c = tâm lòng (px ảnh, y xuống), t / b = mép trên / dưới, -1 = không lòng
    var SLOT = {"g_plaque":{"w":672,"h":140,"step":4,"c":[-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,78.5,73.5,70.5,68.5,68.0,68.5,76.0,76.0,76.0,75.5,74.5,74.0,73.5,72.5,72.0,71.5,71.0,71.0,70.0,69.0,69.0,69.0,68.0,67.5,67.5,66.5,66.5,65.5,65.5,65.5,64.5,64.5,64.5,63.5,63.5,63.5,63.5,63.0,62.5,62.5,62.5,62.0,62.0,62.0,61.5,61.5,61.5,61.5,61.5,61.5,61.0,61.0,61.0,61.0,61.0,61.0,61.0,61.0,61.0,61.5,61.5,61.5,61.5,61.5,61.5,61.5,61.5,61.5,61.5,62.0,62.5,62.5,63.0,63.0,63.5,63.5,63.5,63.5,64.0,64.0,65.0,65.0,65.0,65.5,66.0,66.5,67.0,67.0,67.5,68.5,68.5,68.5,69.5,70.0,70.5,70.5,71.5,72.5,72.5,73.5,74.0,74.5,75.0,76.0,76.5,76.0,76.5,68.0,68.0,68.5,70.5,73.5,84.5,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1],"t":[-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,68,56,51,47,44,41,39,37,36,34,33,33,32,31,30,30,29,29,28,27,27,27,26,26,26,25,25,24,24,24,23,23,23,22,22,22,22,21,21,21,21,21,21,21,20,20,20,20,20,20,20,20,20,20,20,20,20,20,20,20,20,20,20,20,20,20,20,20,20,21,21,21,21,21,22,22,22,22,22,22,23,23,23,24,24,24,25,25,25,26,26,26,27,27,28,28,29,30,30,31,32,33,33,35,36,37,39,41,43,46,50,55,82,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1],"b":[-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,89,91,90,90,92,96,113,115,116,117,116,115,115,114,114,113,113,113,112,111,111,111,110,109,109,108,108,107,107,107,106,106,106,105,105,105,105,105,104,104,104,103,103,103,103,103,103,103,103,103,102,102,102,102,102,102,102,102,102,103,103,103,103,103,103,103,103,103,103,103,104,104,105,105,105,105,105,105,106,106,107,107,107,107,108,109,109,109,110,111,111,111,112,113,113,113,114,115,115,116,116,116,117,117,117,115,114,95,93,91,91,92,87,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1]},"c_htp_plaque":{"w":853,"h":152,"step":4,"c":[-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,79.0,75.0,76.0,76.0,77.0,76.5,76.5,76.5,76.0,75.5,76.5,75.5,76.0,76.0,76.0,76.0,76.0,76.0,76.0,76.0,76.0,76.0,76.0,76.0,76.0,76.0,76.0,76.0,76.0,76.5,76.0,76.0,76.0,76.0,76.0,76.0,75.5,75.5,76.0,76.0,76.0,76.0,76.0,76.0,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,76.0,76.0,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,76.0,75.5,75.5,76.0,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,76.0,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,76.0,75.5,75.5,75.5,75.5,75.5,75.5,76.0,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,75.5,76.0,76.0,75.5,76.0,76.0,76.0,76.0,76.0,75.5,75.5,76.0,76.0,76.0,76.0,75.5,76.0,76.0,76.0,76.0,76.0,76.0,76.0,76.0,76.0,76.0,76.5,76.5,76.0,76.5,75.5,75.5,76.5,75.5,76.5,75.5,74.5,75.0,75.5,76.5,75.5,75.5,76.5,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1],"t":[-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,76,60,48,43,41,37,33,31,28,26,26,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,25,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,25,24,24,25,24,24,24,24,24,24,24,24,24,24,25,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,25,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,25,24,24,24,24,24,24,24,24,24,24,24,25,25,24,25,24,24,26,26,29,29,31,33,37,43,46,54,68,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1],"b":[-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,82,90,104,109,113,116,120,122,124,125,127,127,128,128,128,128,128,128,128,128,128,128,128,128,128,128,128,128,128,128,128,128,128,128,128,128,127,127,128,128,128,128,128,128,127,127,127,127,127,127,127,127,127,128,128,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,128,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,128,128,127,128,128,128,128,128,127,127,128,128,128,127,127,128,128,128,128,128,128,128,128,128,128,128,128,128,128,127,127,127,125,124,122,118,117,114,110,105,97,85,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1]},"c_nq_rib":{"w":621,"h":171,"step":4,"c":[-1,-1,-1,-1,85.0,84.0,84.5,86.0,86.5,86.5,84.5,83.5,101.5,99.5,99.0,98.5,98.0,98.5,116.5,101.5,112.0,54.5,71.0,68.5,66.0,64.0,62.0,61.0,60.5,60.0,59.5,59.5,58.5,58.0,58.5,58.5,59.5,59.0,60.0,60.5,60.5,62.0,62.0,63.5,63.0,64.5,65.0,65.5,66.0,68.0,68.5,69.5,70.5,70.5,71.5,72.5,72.5,73.5,74.0,75.0,75.0,75.5,76.0,76.0,76.5,77.0,77.5,77.5,77.5,78.0,78.0,78.0,78.5,78.5,79.0,78.5,78.5,78.5,78.5,78.5,78.5,78.5,78.5,78.5,78.5,78.5,77.5,77.5,77.5,77.0,76.5,76.5,75.5,75.5,74.5,74.0,73.5,72.5,72.5,72.0,70.5,71.0,70.0,68.5,68.0,67.0,66.0,65.0,64.0,63.0,63.0,62.0,61.0,61.0,60.5,59.5,59.5,58.5,58.5,58.5,58.5,58.0,58.0,58.5,59.0,59.5,60.5,62.0,62.5,64.5,46.0,67.5,70.5,51.5,118.0,117.0,98.5,98.5,98.5,98.5,98.5,99.0,99.0,101.0,83.5,103.0,87.0,86.5,86.0,85.0,84.5,85.0,85.0,-1,-1,-1],"t":[-1,-1,-1,-1,80,75,72,71,68,67,64,65,64,61,61,60,60,61,97,67,88,32,30,28,26,24,22,21,21,19,19,19,18,17,17,17,18,17,18,19,18,20,20,21,20,22,22,22,23,25,26,27,28,28,29,30,29,31,31,32,32,33,33,33,33,34,35,35,34,35,35,35,36,36,36,35,35,35,35,35,36,36,36,36,36,36,35,35,35,35,34,34,33,33,32,31,31,30,30,30,28,29,28,26,26,25,24,23,22,21,21,20,19,20,19,18,18,17,17,17,17,17,17,18,18,19,19,21,21,23,24,24,26,28,99,98,62,61,61,61,60,61,61,64,65,64,67,67,71,73,75,80,82,-1,-1,-1],"b":[-1,-1,-1,-1,90,93,97,101,105,106,105,102,139,138,137,137,136,136,136,136,136,77,112,109,106,104,102,101,100,101,100,100,99,99,100,100,101,101,102,102,103,104,104,106,106,107,108,109,109,111,111,112,113,113,114,115,116,116,117,118,118,118,119,119,120,120,120,120,121,121,121,121,121,121,122,122,122,122,122,122,121,121,121,121,121,121,120,120,120,119,119,119,118,118,117,117,116,115,115,114,113,113,112,111,110,109,108,107,106,105,105,104,103,102,102,101,101,100,100,100,100,99,99,99,100,100,102,103,104,106,68,111,115,75,137,136,135,136,136,136,137,137,137,138,102,142,107,106,101,97,94,90,88,-1,-1,-1]},"c_nq_plate":{"w":242,"h":108,"step":4,"c":[-1,-1,-1,-1,-1,55.5,54.5,54.5,54.0,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.5,53.0,53.5,53.5,53.5,53.5,53.5,53.5,53.5,52.5,53.0,53.5,54.0,54.0,-1,-1,-1,-1],"t":[-1,-1,-1,-1,-1,25,24,19,15,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,14,16,22,25,27,-1,-1,-1,-1],"b":[-1,-1,-1,-1,-1,86,85,90,93,93,93,93,93,93,93,93,93,93,93,93,93,93,93,93,93,93,93,93,93,93,93,93,93,93,93,93,93,93,93,93,93,93,93,93,92,93,93,93,93,93,93,93,91,90,85,83,81,-1,-1,-1,-1]},"btn_dark":{"w":683,"h":146,"step":4,"c":[-1,-1,-1,-1,-1,-1,73.0,70.5,72.5,72.5,71.5,72.0,72.0,72.0,72.0,72.0,72.0,72.0,71.5,71.5,71.5,71.5,71.5,71.5,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,74.5,74.5,74.5,71.0,71.0,71.0,71.0,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,74.5,71.0,74.5,74.5,74.5,74.5,74.5,71.0,71.0,71.0,74.5,74.5,74.5,74.5,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.5,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.0,71.5,71.5,71.5,71.0,71.5,75.0,75.0,75.0,71.5,71.5,72.0,72.0,71.5,71.0,72.5,71.5,72.5,-1,-1,-1,-1,-1,-1],"t":[-1,-1,-1,-1,-1,-1,58,48,41,37,33,29,26,24,23,21,20,19,18,18,18,18,18,18,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,24,24,24,17,17,17,17,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,17,24,24,24,24,24,17,17,17,24,24,24,24,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,18,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,18,18,18,17,18,25,26,27,21,23,25,28,31,34,39,45,53,-1,-1,-1,-1,-1,-1],"b":[-1,-1,-1,-1,-1,-1,88,93,104,108,110,115,118,120,121,123,124,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,125,124,123,122,120,119,116,112,108,106,98,92,-1,-1,-1,-1,-1,-1]}};
    /**
     * Tâm lòng (đv so với tâm node slice3 ngang name W x H cap; + = lên) trung bình trên khoảng chữ [xa, xb] (đv quanh tâm node).
     * Lòng cong (g_plaque võng giữa, ruy băng c_nq_rib cong) -> tâm đổi theo cột: lấy trung bình đúng phần chữ phủ.
     * cap 0 = sprite thường co theo W x H (cột ảnh = u / (W / S.w)).
     */
    function slotMid(name, W, H, cap, xa, xb) {
        var S = SLOT[name];
        if (!S || !W || !H) return 0;
        cap = cap || 0;
        var k = H / S.h, cw = cap * k, mw = Math.max(1e-6, W - 2 * cw), sum = 0, n = 0;
        for (var x = xa; x <= xb + 0.01; x += Math.max(1, (xb - xa) / 40)) {
            var u = x + W / 2, src = cw > 0 && u < cw ? u / k : cw > 0 && u > W - cw ? S.w - (W - u) / k : cap + (u - cw) * (S.w - 2 * cap) / mw;
            var c = S.c[Math.max(0, Math.min(S.c.length - 1, Math.round(src / S.step)))];
            if (c < 0) continue;
            sum += c; n++;
        }
        return n ? (S.h / 2 - sum / n) * k : 0;
    }
    /**
     * Tâm CHỮ HOA lệch tâm nhãn bao nhiêu (đv, + = lên) ở cỡ chữ fs: LabelTTF Android cao theo hhea (Merriweather 1968 / -546,
     * chữ hoa 1486 / 2000 em; Nunito 1011 / -353, chữ hoa 714 / 1000) - đo máy 03/12 (1080 x 2160): CASE FILES +1,0 px cỡ 85,
     * MISSIONS +1,1 px cỡ 46 (tính: +1,4 / +1,3).
     */
    function capDy(font, fs) { return (font === 'round' ? 0.028 : 0.016) * fs; }
    /** Tâm MỰC chuỗi lệch tâm chữ hoa (đv, + = lên): chuỗi toàn '?' (Merriweather: '?' -16..1816 / 2000 em, chữ hoa 0..1486) cao hơn. */
    function inkDy(str, font, fs) { return /^\?+$/.test(str) && font !== 'round' ? 0.0785 * fs : 0; }
    /** Đặt nhãn t (MNArt.label, cỡ fs, font) vào giữa lòng bảng slice3 (name, W, H, cap) tâm (x, y) trong cha: trả y nhãn. */
    function slotLabelY(t, fs, font, name, W, H, cap, y) {
        var tw = MNArt.w(t), sc = t.getScaleY ? t.getScaleY() : 1;
        return y + slotMid(name, W, H, cap, -tw / 2, tw / 2) - capDy(font, fs * sc);
    }
    /** Chữ ẢNH tiêu đề (txImg, có _ink) vào giữa lòng bảng sprite plq (co đều, cùng cha): tâm thân chữ = tâm lòng, ngang = tâm bảng. */
    function txToSlot(sp, plq, name) {
        var q = plq.getPosition(), tw = MNArt.w(sp);
        sp.setPosition(q.x - sp._ink.dx, q.y + slotMid(name, MNArt.w(plq), MNArt.h(plq), 0, -tw / 2, tw / 2) - sp._ink.dy);
    }

    // ---------------------------------------------------------------- CASE SOLVED (PA1 anh chọn 01/12)
    /**
     * Ảnh 3 mảnh (giữ 2 đầu, kéo thân giữa): ngang (vert false) = co theo cao H, 2 đầu cap px; dọc = co theo rộng W, đầu trên cap,
     * đầu dưới cap2. Trả node W x H (anchor giữa, _bs = [1, 1] để chữ ảnh / nhún nút đo đúng). Không vẽ gì thêm - chỉ cắt ảnh có sẵn.
     */
    // bản thu nhỏ trước (tools/mn/ui_small.py, anh 03/12 "mép nút play nham nhở"): ảnh co mạnh -> GPU lấy mẫu không mipmap làm viền
    // răng cưa; co <= f * 1,25 thì dùng <tên>_s (Lanczos sẵn ở tỉ lệ f), cap / cap2 nhân f
    var SMALL = { c_btn_green: 0.6, c_pill_time: 0.45 };
    /**
     * Ảnh viên / nút bo tròn 2 đầu: bề ngang đầu bo (px ảnh, đo cột alpha + chừa viền vàng, tools: scratch m147). Đặt w x h khác tỉ lệ
     * ảnh thì KHÔNG kéo cả ảnh (anh 07/12 "slot thông báo finish bị kéo dãn méo 2 đầu") mà slice3: 2 đầu co đều, chỉ giãn thân giữa.
     */
    var PILLCAP = { btn_dark: 75, btn_green: 95, c_nq_btn_g: 75, c_nq_btn_y: 75, c_btn_green: 150, c_btn_red: 150, g_btn_gold: 80, g_bar_gr: 31, c_pill_time: 90 };
    /**
     * Ruột thanh tiến độ 3 đoạn (anh 07/12 "thanh progress có bị méo đầu không"): ruột ảnh có 2 đầu bo -> kéo cả ảnh theo W x H khác tỉ
     * lệ thì đầu bo méo. Cắt 3 mảnh (đầu trái cL px | thân | đầu phải cR px), MỖI mảnh là cc.ProgressTimer BAR (mặt cắt thẳng, không scale
     * ruột theo tiến độ): 2 đầu co ĐỀU theo cao H, thân chỉ giãn ngang. setPercentage(v) chia độ dài v % x W lần lượt cho 3 mảnh.
     */
    var BARCAP = { g_bar_fill: [30, 26], ld_fill: [64, 61] };
    function bar3(name, W, H) {
        var cp = BARCAP[name] || [0, 0], sz = MNArt.sprite(name).getContentSize(), sw = sz.width, sh = sz.height, k = H / sh;
        var cL = cp[0], cR = cp[1], wl = cL * k, wr = cR * k, bw = sw - cL - cR, mw = Math.max(1, W - wl - wr);
        var n = new cc.Node(), PT = typeof cc.ProgressTimer === 'function';
        n.setContentSize(cc.size(W, H));
        n.setAnchorPoint(0.5, 0.5);
        n.setCascadeOpacityEnabled(true);
        var mk = function (rx, rw, kx, x0) {
            var sp = MNArt.sprite(name);
            sp.setTextureRect(cc.rect(rx, 0, rw, sh));
            var t = sp;
            if (PT) { t = new cc.ProgressTimer(sp); t.setType(cc.ProgressTimer.TYPE_BAR); t.setMidpoint(cc.p(0, 0.5)); t.setBarChangeRate(cc.p(1, 0)); }
            t.setScale(kx, k);
            t.setPosition(x0 + rw * kx / 2, H / 2);
            n.addChild(t, 1);
            return t;
        };
        var parts = cL ? [mk(0, cL, k, 0), mk(cL, bw, mw / bw, wl), mk(sw - cR, cR, k, wl + mw)] : [mk(0, sw, W / sw, 0)];
        var lens = cL ? [wl, mw, wr] : [W];
        n.setPercentage = function (v) {
            v = Math.max(0, Math.min(100, +v || 0));
            n._pct = v;
            var len = v / 100 * W;
            for (var i = 0; i < parts.length; i++) {
                var f = Math.max(0, Math.min(1, len / lens[i]));
                len -= lens[i];
                if (PT) { parts[i].setPercentage(f * 100); parts[i].setVisible(f > 0); }
                else parts[i].setVisible(f > 0);
            }
        };
        n.getPercentage = function () { return n._pct || 0; };
        n._bar3 = { parts: parts, W: W, H: H };
        n.setPercentage(0);
        return n;
    }
    /** Rãnh g_bar_gr cao gH: phần thấy (alpha hàng 3..58 / 62 px) cao hơn tâm node 0,5 px ảnh -> ruột đặt cao hơn bấy nhiêu cho đồng tâm. */
    function barFillY(gH) { return gH * 0.5 / 62; }
    /** Viên c_pill_time cao h: tâm mặt (hàng 24..164 / 190 px) so với tâm node (+ = lên). */
    function pillFaceY(h) { return h * (95 - 94) / 190; }
    function pill(name, w, h) {
        var cs = MNArt.has(name) ? MNArt.sprite(name).getContentSize() : null;
        if (!cs || !w || !h || !PILLCAP[name] || Math.abs((w / h) / (cs.width / cs.height) - 1) <= 0.02) return MNArt.sprite(name, w, h);
        if (w < h * cs.width / cs.height) {                 // hẹp hơn ảnh: co đều theo ngang (không bóp 2 đầu), cao theo đó
            return MNArt.sprite(name, w);
        }
        return slice3(name, w, h, PILLCAP[name]);
    }
    function slice3(name, W, H, cap, vert, cap2) {
        var f0 = SMALL[name], sz0 = f0 && MNArt.sprite(name).getContentSize();
        if (f0 && (vert ? W / sz0.width : H / sz0.height) <= f0 * 1.25 && MNArt.has(name + '_s')) {
            name = name + '_s'; cap = cap * f0; if (cap2 !== undefined) cap2 = cap2 * f0;
        }
        var n = new cc.Node(), sz = MNArt.sprite(name).getContentSize(), sw = sz.width, sh = sz.height, c2 = cap2 === undefined ? cap : cap2;
        n.setContentSize(cc.size(W, H));
        n.setAnchorPoint(0.5, 0.5);
        n.setCascadeOpacityEnabled(true);
        n._bs = [1, 1];
        var pc = function (rx, ry, rw, rh, x, y, kx, ky, z) {
            var sp = MNArt.sprite(name);
            sp.setTextureRect(cc.rect(rx, ry, rw, rh));
            sp.setScale(kx, ky);
            sp.setPosition(x, y);
            n.addChild(sp, z || 1);      // thân z 0 dưới, 2 đầu z 1 đè lên chỗ lấn
        };
        if (!vert) {
            var k = H / sh, cw = cap * k, mw = W - 2 * cw;
            pc(0, 0, cap, sh, cw / 2, H / 2, k, k);
            pc(cap, 0, sw - 2 * cap, sh, cw + mw / 2, H / 2, (mw + 4) / (sw - 2 * cap), k, -1);     // thân lấn 2 px mỗi đầu: không hở vệt nối
            pc(sw - cap, 0, cap, sh, W - cw / 2, H / 2, k, k);
        } else {
            var q = W / sw, th = cap * q, bh = c2 * q, mh = H - th - bh;
            pc(0, 0, sw, cap, W / 2, H - th / 2, q, q);
            pc(0, cap, sw, sh - cap - c2, W / 2, bh + mh / 2, q, (mh + 4) / (sh - cap - c2), -1);
            pc(0, sh - c2, sw, c2, W / 2, bh / 2, q, q);
        }
        return n;
    }
    /**
     * Quầng sáng 9 mảnh (c_sv_glow / c_sv_halo, Codex vẽ theo PA1 01/12): lòng quầng = vùng trống giữa ảnh (mép 50 % sáng:
     * in = [trái, phải, trên, dưới] px ảnh), rx / ry = phần bo của lòng giữ ở mảnh góc. Bề dày quầng + phần bo giữ tỉ lệ k
     * (đv / px ảnh), các mảnh giữa kéo cho lòng quầng ôm đúng Wi x Hi. Trả node anchor giữa, tâm = tâm lòng quầng.
     */
    function glow9(name, sw, sh, inn, rx, ry, Wi, Hi, k) {
        var n = new cc.Node(), xs = [0, inn[0] + rx, inn[1] - rx, sw], ys = [0, inn[2] + ry, inn[3] - ry, sh];
        var cw = [xs[1] * k, 0, (sw - xs[2]) * k], ch = [ys[1] * k, 0, (sh - ys[2]) * k];
        cw[1] = Math.max(1, Wi - (2 * rx) * k) ; ch[1] = Math.max(1, Hi - (2 * ry) * k);
        var ow = cw[0] + cw[1] + cw[2], oh = ch[0] + ch[1] + ch[2];
        n.setContentSize(cc.size(ow, oh));
        // anchor = tâm lòng quầng (lòng bắt đầu ở inn[0] * k từ trái, inn[2] * k từ trên)
        n.setAnchorPoint((inn[0] * k + Wi / 2) / ow, 1 - (inn[2] * k + Hi / 2) / oh);
        n.setCascadeOpacityEnabled(true);
        for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) {
            var rw = xs[i + 1] - xs[i], rh = ys[j + 1] - ys[j];
            if (rw <= 0 || rh <= 0) continue;
            var sp = MNArt.sprite(name);
            sp.setTextureRect(cc.rect(xs[i], ys[j], rw, rh));
            sp.setScale((cw[i] + (i === 1 ? 0.6 : 0)) / rw, (ch[j] + (j === 1 ? 0.6 : 0)) / rh);      // giữa lấn 0,3 đv: không hở vệt nối
            sp.setPosition((i ? cw[0] : 0) + (i === 2 ? cw[1] : 0) + cw[i] / 2, oh - ((j ? ch[0] : 0) + (j === 2 ? ch[1] : 0) + ch[j] / 2));
            n.addChild(sp);
        }
        return n;
    }
    var GLOW_IN = [93, 312, 94, 819], HALO_IN = [141, 868, 130, 275];
    /** Nút từ node (3 mảnh) vào hộp popup + danh sách chạm. */
    function nodeBtn(p, node, x, y, cb, z) {
        node.setPosition(x, y);
        p.box.addChild(node, z === undefined ? 8 : z);
        var b = { node: node, x: x, y: y, w: node.getContentSize().width, h: node.getContentSize().height, cb: cb, on: true, sound: 'button' };
        p.buttons.push(b);
        return b;
    }

    /**
     * CASE SOLVED theo PA1 (xem/so/so_case_solved_mockup_2pa.png, cột trái - anh chọn 01/12). Toạ độ = px tờ mockup đo bằng script
     * (manor-art/t6: khung xanh x 102..516, y 276..867), quy về đv hộp: K = 884 / 414, gốc = tâm khung (309, 571,5). Mảnh: kit t6 (con
     * dấu, ruy băng, khung chân dung, GUILTY, tấm kết luận, viên thời gian, nút xanh) + kit PA1 Codex (svkit: nút vàng, nút video tím,
     * tấm PHẦN THƯỞNG, khiên, chữ ảnh EN / VI). Lần giải đầu: tấm thưởng + nút vàng to "CLAIM x2 ▶" + nút xanh nhỏ NEXT CASE.
     * Giải lại / hướng dẫn: như cột REPLAY (không tấm thưởng, chỉ NEXT CASE to). Xem x2 xong: khiên bay vào tấm, +1 -> +2, nút vàng
     * biến mất, NEXT CASE lên chỗ nút vàng to bằng cỡ REPLAY. Không còn ALL CASES (về sảnh = nút ← / phím back).
     */
    /** Đổi chữ MỌI bản LabelTTF của nhãn viền (MNArt.label outline: chỉ _lb thì viền giữ chữ cũ). */
    function setAll(lb, str) {
        var ks = lb.getChildren ? lb.getChildren() : [];
        for (var j = 0; j < ks.length; j++) if (ks[j].setString) ks[j].setString(str);
    }
    /** Vệt sáng lướt qua mặt nút (fx_glint cộng sáng, ClippingNode khuôn = hộp nút: không loé ra ngoài nút). */
    function shine(btn, delay, once) {
        if (!MNArt.has('fx_glint') || typeof cc.ClippingNode !== 'function' || typeof cc.DrawNode !== 'function') return;
        var cs = btn.getContentSize(), w = cs.width, h = cs.height, m = h * 0.12;
        var stn = new cc.DrawNode();
        stn.drawPoly([cc.p(m, m), cc.p(w - m, m), cc.p(w - m, h - m), cc.p(m, h - m)], cc.color(255, 255, 255, 255), 0, cc.color(255, 255, 255, 255));
        var clip = new cc.ClippingNode(stn);
        clip._clipRect = [m, m, w - m, h - m];
        btn.addChild(clip, 6);
        var g = MNArt.sprite('fx_glint', 0, h * 1.4);
        if (g.setBlendFunc) g.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        g.setRotation(18); g.setPosition(-h, h / 2); g.setOpacity(200);
        clip.addChild(g);
        if (once) {         // 1 lượt (nút vừa đổi trạng thái), xong gỡ khuôn
            clip.runAction(cc.sequence(cc.delayTime((delay || 0) + 0.6), cc.removeSelf()));
            g.runAction(cc.sequence(cc.delayTime(delay || 0), cc.moveTo(0.55, cc.p(w + h, h / 2)).easing(cc.easeSineInOut())));
            return;
        }
        g.runAction(cc.repeatForever(cc.sequence(cc.delayTime(delay || 0), cc.moveTo(0.55, cc.p(w + h, h / 2)).easing(cc.easeSineInOut()),
            cc.callFunc(function () { g.setPositionX(-h); }), cc.delayTime(2.2))));
    }
    function solved(B, o) {
        var P = B.P, T = MNText.T, mur = P.chars[P.murderer], vic = P.chars[P.victim];
        var K = 884 / 414, X = function (sx) { return (sx - 309) * K; }, Y = function (sy) { return (571.5 - sy) * K; };
        var coins = o.coins, showX2 = !!(o.first && !B.tutorial && coins > 0), reward = showX2;
        // REPLAY (cột phải tờ mockup, K riêng 884 / 301): NEXT CASE cách viên thời gian 81,5 px, rộng 250 px; đáy khung dưới nút 62 px
        // giữ chân mục 2 (mockup gc_s3_solved, 02/12): hàng 3 sao + chú thích chèn DƯỚI viên giờ, mọi món dưới dời xuống SH đv
        // (đo tờ S3 theo khung: 1 px tờ = 2,295 đv, hiệu chỉnh bằng vạch trong khung trên ảnh dựng; lần đầu SH 191 = chữ REWARD
        //  cách đáy viên giờ 232 đv như tờ, REPLAY thêm dòng "Best" SH 211 = đỉnh NEXT CASE cách đáy viên 336 đv)
        var SR = !B.tutLv && o.stars ? o.stars : null, RW = !!(o.first && coins > 0), SH = SR ? (RW ? 182.6 : 222.4) : 0;
        var YB = function (sy) { return Y(sy) - SH; };
        var KR = 884 / 301, yPill = Y(548), yNextR = yPill - 81.5 * KR - SH, wNextR = 250 * KR;
        // anh 03/12 "Next case nhỏ bị đè vào mép dưới": khung bản thưởng dài thêm 10 đv + NEXT CASE nhỏ nâng lên (YB 815,4) -> đáy nút cách
        // vạch chỉ vàng trong viền đáy (c_panel: vạch y 749 / 789 px ảnh = 51,5 đv trên đáy khung) 18 đv, cách đáy CLAIM x2 ~16 đv
        var botY = reward ? YB(867) - 10 : yNextR - 62 * KR;
        var PIN = 40 * 884 / 687;      // vạch chỉ vàng = mép trong viền đáy khung, tính từ đáy khung (đv)
        var p = new MNUi.Pop(B, 900, 1750, { panel: false, closable: false, dim: 130 });
        // anh 12/12 "tắt popup nào thì mới ra popup tiếp theo": LÊN HẠNG rồi đồ trang trí sự kiện (S6) xếp hàng SAU khi đóng CASE SOLVED,
        // mỗi cái đóng xong mới mở cái sau, cuối cùng mới sang vụ / về sảnh (trước đây tự bật sau 2,5 s đè lên CASE SOLVED)
        var ru = !B.tutLv && B.progRes && B.progRes.rankUp, eo = !B.tutLv && B.progRes && B.progRes.evOrn, queue = [];
        if (ru) queue.push(function () { return MNBook.rankUp(B, ru); });
        if (eo) queue.push(function () { return MNEvent.reward(B, B.progRes); });
        function after(fin) {
            var f = queue.shift();
            if (!f) { fin(); return; }
            var q = f();
            if (q) q.onClose = function () { after(fin); }; else after(fin);
        }
        p.onBack = function () { p.closeFx(function () { after(function () { B.toLobby(true); }); }); };
        var rays = p.art('c_rays', 1600, 0, Y(400), 1);      // tia toả ra 2 bên khung như PA1
        rays.runAction(cc.repeatForever(cc.rotateBy(24, 360)));
        // khung xanh: c_panel kéo dọc phần thân (giữ 2 đầu bo + đường chỉ) cho cao như PA1
        var topY = Y(276), pan = slice3('c_panel', 884, topY - botY, 100, true, 109);
        p.add(pan, 0, (topY + botY) / 2, 2);
        // quầng vàng mép khung như PA1: dày ~22 px PA1 (k = 22 K / 93 px ảnh), mờ vừa
        // đáy quầng dừng 120 đv trên đáy khung: góc dưới khung có hoa văn lõm, quầng góc nằm khuất sau khung, chỉ còn quầng 2 bên
        var GK = 22 * K / 93, glw = p.add(glow9('c_sv_glow', 403, 921, GLOW_IN, 50, 50, 884, topY - botY - 120, GK), 0, (topY + botY + 120) / 2, 1);
        glw.setOpacity(170);
        var rib = p.art('c_rib', 445.5 * K, X(308.5), Y(291.5), 9);      // ruy băng PA1 (Codex 01/12, đuôi rủ nhọn như PA1): tỉ lệ + tâm khớp mẫu có mặt nạ trên tờ PA1
        var big = p.art(MNArt.square(mur), 157 * K * 0.848, X(303.5), Y(371.5) - 10.5, 4);
        var frame = p.art('c_pframe', 157 * K, X(303.5), Y(371.5), 5);
        var gu = p.art('c_guilty', 117 * K, X(410.5), Y(418), 7);
        gu.setRotation(-8);
        var PQ = { w: 355 * K, h: 85.3 * K, y: Y(482.5) };
        p.add(slice3('c_plaque', PQ.w, PQ.h, 90), X(309.5), PQ.y, 4);
        // câu kết luận PA1: cả câu navy đậm, 2 dòng; tên người nối bằng khoảng trắng không ngắt (không tách "Lord / Victor")
        // anh 02/12 "text đè": chữ nằm TRỌN trong mặt kem tấm (đo alpha c_plaque: mặt y 26..178 / 205, x 33..711 / 749), lề trên / dưới
        // >= 12 % mặt, canh giữa mặt theo nét chữ thật (Merriweather Black: thân chữ cao ~0,82 hộp nhãn, lệch lên ~3 % hộp)
        var nb = function (n) { return String(n).replace(/ /g, ' '); };
        // anh 12/12 "nhấn nhá highlight": tên thủ phạm + nạn nhân tô đỏ rượu (rich, cụm tên không gãy dòng)
        var t1 = MNArt.rich(MNText.fmt(T.verdict, MNText.who(mur.name), MNText.who(vic.name)), 64, C.navy, 700, 1.15,
            { font: 'black', bfont: 'black', bcol: C.burgundy, keep: true, center: true });
        var fH = PQ.h * 152 / 205, fW = PQ.w * (711 - 33) / 749;
        MNArt.fit(t1, fW - 2 * 0.09 * fH - 30, fH * 0.74 / 0.82);
        var t1h = t1.getContentSize().height * t1.getScaleY();
        p.add(t1, X(309.5), PQ.y - t1h * 0.03, 6);
        t1._face = [X(309.5), PQ.y, fW, fH];
        var tpill = p.add(slice3('c_pill_time', 237 * K, 39.9 * K, 100), X(308.5), yPill, 4);
        var st = p.text(MNText.fmt(T.solvedIn, MNText.clock(B.sec)), 58, X(309.5), Y(546), C.cream, { font: 'round', outline: C.shadow });
        MNArt.fit(st, 185 * K, 36 * K);      // chữ chừa lề ~25 px mỗi bên viên như PA1 (giờ dài 15:27 vẫn trong viên)
        var starN = [];
        if (SR) {
            // đáy viên giờ -> đỉnh phần vàng sao 18,4 đv, sao rộng 160 đv (tâm -75,2 dưới đáy viên), chú thích cao chữ hoa 32 đv tâm
            // -160,6; tâm ngang theo tờ: -219 / +1 / +231 đv. REPLAY: dòng "Best: N stars" tâm -262 (rộng 287 đv)
            // tờ S3 vẽ 2 màn khác tỉ lệ (REPLAY to hơn ~10 %): mỗi trạng thái 1 bộ số đo riêng theo màn của nó (đo máy v92, do_s3.py)
            var Q = RW ? { w: 160, y: 69.2, c: 155.6, cw: 244 } : { w: 171.3, y: 92.9, c: 179, cw: 252.5 };
            var pB = yPill - 39.9 * K / 2, yS = pB - Q.y, yC = pB - Q.c, DXS = [-215.5, 3, 232], CAP = [T.stSolved, T.stNoHint, T.stNoWrong];
            var got = [true, SR.h === 0, SR.w === 0], SW = cc.color(253, 249, 238);      // chữ tờ S3: Merriweather Black trắng ngà + viền tối
            var caps = [], ck = 1;
            for (var si = 0; si < 3; si++) {
                var sp = p.art(got[si] ? 'c_star' : 'c_star_e', Q.w, DXS[si], yS, 5);
                starN.push(sp);
                var cp = MNArt.label(CAP[si], 46, SW, { font: 'black', outline: C.shadow });
                caps.push(cp);
            }
            // cỡ chữ: "No mistakes" rộng 235 đv như tờ (cùng hệ số cho 3 chữ); VI dài hơn thì co để 2 chữ cạnh nhau cách >= 18 đv
            ck = Q.cw / Math.max(1, MNArt.w(caps[2]));
            for (si = 0; si < 2; si++) ck = Math.min(ck, (DXS[si + 1] - DXS[si] - 18) * 2 / Math.max(1, MNArt.w(caps[si]) + MNArt.w(caps[si + 1])));
            for (si = 0; si < 3; si++) { caps[si].setScale(caps[si].getScale() * ck); p.add(caps[si], DXS[si], yC, 6); starN.push(caps[si]); }
            if (!RW) {
                var be = MNArt.label(MNText.fmt(T.stBest, SR.best), 50, SW, { font: 'black', outline: C.shadow });
                be.setScale(be.getScale() * Math.min(312.7 / Math.max(1, MNArt.w(be)), 2));
                p.add(be, 0, pB - 273, 6);
                starN.push(be);
            }
        }
        MNSave.addShields(coins);
        var rwN = [], cl = null, plate = null, shd = null, bx = null;
        if (reward) {
            plate = p.art('c_sv_reward', 311 * K, X(311.5), YB(635), 4, 120.8 * K);
            var rt = new cc.Node();
            rt.setContentSize(cc.size(10, 10)); rt._bs = [1, 1];
            rt.setCascadeOpacityEnabled(true);      // anh 12/12: chữ PHẦN THƯỞNG ẩn cùng tấm thưởng tới lúc bung (trước đây hiện mờ sớm như lỗi)
            // anh 02/12 "text đè": tiêu đề nằm TRỌN trong mặt kem tấm (đo alpha c_sv_reward: mặt y 45..223 / 271 -> tờ 594,7..674), chừa
            // chỗ dấu tiếng Việt; chữ hoa 15 px tờ tâm 611,7; hoa văn 621,5; hàng khiên + số tâm 647 cao <= 46 (đáy mặt - 4)
            p.add(rt, X(310), YB(611.7), 5);
            // tiêu đề REWARD: chữ TTF Merriweather Black navy (anh 02/12 chữ ảnh cũ 1x nhoè; Codex vẽ "THƯỞNG" sai chữ hoa) - cao chữ hoa
            // 19 px tờ như mockup (Merriweather: chữ hoa ~0,743 cỡ), co ngang trong 260 px tờ
            var rwt = MNArt.label(MNText.T.reward, Math.round(16 * K / 0.743), C.navy, { font: 'black' });
            MNArt.fit(rwt, 260 * K, 0);
            rt.addChild(rwt, 3);
            rwt.setPosition(5 + 0.5 * K, 5);
            rwN.push(p.art('c_sv_divider', 198 * K, X(310), YB(622), 5));      // đường hoa văn dưới chữ REWARD (cắt từ PA1)
            shd = p.art('c_sv_shield', 47 * K * 234 / 274, X(274), YB(648.5), 5);
            cl = MNArt.label('+' + coins, 100, C.navy, { font: 'black' });      // không đếm từ +0 (điều phối 02/12: "+0" mời x2 = lỗi)
            MNArt.fit(cl, 80 * K, 66 * K);
            p.add(cl, X(338), YB(649.5), 6);
            rwN = rwN.concat([plate, rt, shd, cl]);
        }
        // NEXT CASE xanh: nhỏ dưới nút vàng (PA1) / to như REPLAY
        var nW = reward ? 243.5 * K : wNextR, nH = nW * 47.5 / 243.5, nY = reward ? YB(815.4) : yNextR;
        var nn = slice3('c_btn_next', nW, nH, 150);
        var bn = nodeBtn(p, nn, X(308), nY, function () { p.closeFx(function () { after(function () { B.nextCase(); }); }); });
        bn.txt = txImg(nn, 'c_tx_nextc', 25 * K * nW / (243.5 * K), (312.5 - 308) * K * nW / (243.5 * K), 1.5 * K * nW / (243.5 * K), nW * 0.76);
        if (showX2) {
            var gn = slice3('c_sv_btn_gold', 402 * K, 83 * K, 125);
            bx = nodeBtn(p, gn, X(309), YB(742.5), function () {
                if (bx.used) return;
                MNAds.rewarded('x2', function (got) {
                    if (!got) { toast(B, T.noVideo); return; }
                    bx.used = true;
                    bx.on = false;
                    MNSave.addShields(coins);
                    // anh 03/12 "xem video xong ẩn btn x2, next case to ra và căn giữa khoảng trống": nút vàng + quầng thu nhỏ + mờ rồi ẩn;
                    // NEXT CASE to bằng cỡ bản lần đầu (wNextR), trượt vào GIỮA khoảng trống đáy tấm thưởng (c_sv_reward: đáy phần hiện
                    // 14 / 271 px ảnh trên đáy ảnh) .. vạch chỉ vàng viền đáy khung; nảy + vệt sáng lướt. Khung giữ nguyên.
                    gn.stopAllActions();
                    gn.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.22, 0.01).easing(cc.easeBackIn()), cc.fadeOut(0.22)), cc.callFunc(function () { gn.setVisible(false); })));
                    halo.stopAllActions();
                    halo.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.22, 0.01), cc.fadeOut(0.22)), cc.callFunc(function () { halo.setVisible(false); })));
                    nn.stopAllActions();
                    var ks = wNextR / nW, plB = YB(635) - 120.8 * K / 2 + 120.8 * K * 14 / 271, inB = botY + PIN, ny2 = (plB + inB) / 2;
                    nn.runAction(cc.sequence(cc.delayTime(0.12),
                        cc.spawn(cc.moveTo(0.28, cc.p(X(308), ny2)).easing(cc.easeSineOut()), cc.scaleTo(0.28, ks * 1.12).easing(cc.easeSineOut())),
                        cc.scaleTo(0.22, ks).easing(cc.easeBackOut()),
                        cc.callFunc(function () { shine(nn, 0, true); MNUi.Fx.breathe(nn, 0.04, 1.4, 0.4, [ks, ks]); })));
                    nn._bs = [ks, ks];
                    bn.x = X(308); bn.y = ny2; bn.w = wNextR; bn.h = nH * ks;
                    p._x2Next = { y: ny2, top: plB, bot: inB, k: ks };
                    // khiên bay từ nút vào tấm thưởng, số đếm +1 -> +2
                    for (var k = 0; k < 3; k++) {
                        var sh = MNArt.sprite('c_sv_shield', 70);
                        sh.setPosition(X(309) - 100 + k * 100, YB(742.5));
                        sh.setOpacity(0);
                        p.box.addChild(sh, 12);
                        sh.runAction(cc.sequence(cc.delayTime(k * 0.07), cc.fadeIn(0.05),
                            cc.spawn(cc.moveTo(0.25, cc.p(X(276), YB(648))).easing(cc.easeSineIn()), cc.scaleTo(0.25, sh.getScale() * 0.8)),
                            cc.removeSelf()));
                    }
                    MNUi.Fx.countUp(p.layer, cl, coins, coins * 2, 0.3, function (v) { return '+' + v; }, 0.35);
                    p.layer.runAction(cc.sequence(cc.delayTime(0.35), cc.callFunc(function () { MNSound.play('coin'); MNUi.Fx.squash(shd); })));
                    MNUi.Fx.sparkle(p.box, X(311.5), YB(640), 260, 8, 30, 0.35);
                    if (B.onX2) B.onX2();
                });
            });
            bx.txt = txImg(gn, 'c_tx_claim', 40 * K, (290.5 - 309) * K, 2.5 * K, 270 * K);
            // quầng vàng mềm quanh nút (c_sv_halo, Codex theo PA1): lòng viên ôm đúng viền ngoài nút; nằm dưới nút + dưới NEXT CASE
            // (z 7), thở cùng nhịp nút, mất cùng nút sau x2
            // tỉ lệ đều (k = bán kính đầu nút / 72 px) để lòng quầng tròn ôm đúng 2 đầu nút, không hở khe; quầng dày hơn PA1 nên mờ bớt
            var halo = p.add(glow9('c_sv_halo', 1005, 415, HALO_IN, 72, 72, 402 * K, 83 * K, 41.5 * K / 72), X(309), YB(742.5), 7);
            halo.setOpacity(160);
            var vd = MNArt.sprite('c_sv_video', 54 * K * 238 / 230);
            vd.setPosition(gn.getContentSize().width / 2 + (451 - 309) * K, gn.getContentSize().height / 2);
            gn.addChild(vd, 4);
            // 4 sao lấp lánh ở 4 góc nút (vị trí đo trên PA1), nhấp nháy lệch nhịp
            var stars = [[142, 700, 30], [465, 697, 34], [144, 782, 28], [480, 785, 32]];
            for (var si = 0; si < stars.length; si++) {
                var sp = MNArt.sprite('sparkle', stars[si][2] * K);
                sp.setPosition(gn.getContentSize().width / 2 + (stars[si][0] - 309) * K, gn.getContentSize().height / 2 + (742.5 - stars[si][1]) * K);
                gn.addChild(sp, 5);
                var s1 = sp.getScale();
                sp.runAction(cc.repeatForever(cc.sequence(cc.delayTime(0.2 + si * 0.35), cc.spawn(cc.scaleTo(0.25, s1 * 0.45), cc.fadeTo(0.25, 120)),
                    cc.spawn(cc.scaleTo(0.25, s1), cc.fadeTo(0.25, 255)), cc.delayTime(0.9 - si * 0.2))));
            }
        }
        // con dấu đỏ + dấu ? vàng (PA1: trái 154 / 204, phải 466 / 206, trái dưới 86 / 460) + pháo giấy
        // chơi lại vụ đã phá trong chương (anh 12/12 "vẫn cho chơi chương 1 nhưng báo đã nhận quà rồi")
        if (!o.first && !B.tutLv && !B.daily && !B.event && typeof MNStory !== 'undefined')
            p.layer.runAction(cc.sequence(cc.delayTime(0.9), cc.callFunc(function () { if (!p.closed) toast(B, MNStory.T().replayNote); })));
        var stamp = p.art('c_stamp', 318 * K, X(325), Y(122), 10);
        var q1 = p.art('c_qmark1', 34 * K, X(154), Y(204), 3), q2 = p.art('c_qmark2', 36 * K, X(466), Y(206), 3), q3 = p.art('c_qmark1', 28 * K, X(86), Y(460), 1);
        q3.setRotation(-12);
        // anh 03/12 "popup case show sao vẫn để thấp thế? cho giữa màn hình đi": cả KHỐI (đỉnh con dấu CASE SOLVED .. đáy khung chứa
        // ruy băng, sao / thưởng, NEXT CASE) canh GIỮA VÙNG AN TOÀN (dưới tai thỏ, trên banner) như mọi popup - không còn vùng riêng
        // giữa HUD và khay (bản 02/12 làm khối lệch xuống ở màn dài); co đều nếu thiếu chỗ, mép trên vẫn dưới hàng HUD.
        // soát v134 (anh 03/12): CASE SOLVED không to hơn bản v133 - cỡ v133 = co cho khối GIỮ TÂM vùng an toàn [B, TY] mà đỉnh không quá
        // hudY - 78 và đáy không dưới B + 12
        var lift = Math.round(0.03 * ((B.TY || B.H) - (B.B || 0)));        // anh 12/12 "đẩy cao lên 1 chút lên giữa màn hình"
        var sTop = Y(122) + MNArt.h(stamp) / 2, sHH = (sTop - botY) / 2, sC = ((B.TY || B.H) + (B.B || 0)) / 2 + lift;
        var f133 = B.hudY !== undefined ? Math.min((B.hudY - 78 - sC) / sHH, (sC - (B.B || 0) - 12) / sHH) : 1;
        p.lift = lift;          // tâm khối cao hơn giữa vùng (co thêm chút cho đỉnh vẫn dưới HUD)
        p.place(sTop, botY, undefined, undefined, Math.max(0.3, f133));
        p.open();
        // ===== màn mở SƯỚNG (anh 03/12 "popup kết thúc tẻ nhạt... cảm giác sung sướng vì tìm ra lời giải"), ~2,2 s, chạm = tua:
        // 0 popup bung (Pop.open) + con dấu + ruy băng; 0,15 chân dung TRỒI lên + tia sáng toả sau; 0,6 tem GUILTY ĐẬP xuống (to -> nhỏ,
        // chân dung rung, màn rung, tiếng đập); 0,8 pháo hoa + pháo giấy + lấp lánh; 0,95 "Solved in" đếm lên; 1,15 sao bay vào từng
        // cái; 1,6 thưởng nảy; 1,85 nút NEXT CASE bật lên + vệt sáng lướt. Khung / ruy băng / tấm chữ / viên giờ có từ khung đầu.
        var TL = [], at = function (t, f) { TL.push({ t: t, f: f }); }, doneIntro = false;
        stamp.setOpacity(0);
        stamp.setScale(stamp.getScale() * 1.8);
        var s0 = stamp.getScale() / 1.8;
        stamp.runAction(cc.sequence(cc.delayTime(0.04), cc.spawn(cc.fadeIn(0.1), cc.scaleTo(0.2, s0).easing(cc.easeBackOut()))));
        var ry = rib.getPositionY();
        rib.setPositionY(ry + 40);
        rib.runAction(cc.moveTo(0.3, cc.p(rib.getPositionX(), ry)).easing(cc.easeBackOut()));
        var core = [t1, st, tpill];
        for (var r = 0; r < core.length; r++) MNUi.Fx.popIn(core[r], 0, undefined, 0.8);
        // tia sáng sau chân dung (cộng sáng, quay chậm)
        var ar = p.art('c_rays', 157 * K * 2.3, X(303.5), Y(371.5), 3);
        if (ar.setBlendFunc) ar.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        var arK = ar.getScale();
        ar.setScale(0.01); ar.setOpacity(0);
        // chân dung + khung: chờ dưới, trồi lên
        var bigY = big.getPositionY(), frY = frame.getPositionY(), bK = big.getScale(), fK = frame.getScale();
        big.setOpacity(0); frame.setOpacity(0); big.setPositionY(bigY - 90); frame.setPositionY(frY - 90); big.setScale(bK * 0.7); frame.setScale(fK * 0.7);
        var guK = gu.getScale();
        gu.setOpacity(0);
        var stars0 = [];
        if (SR) for (var sj = 0; sj < 3; sj++) { var sn = starN[sj]; stars0.push({ n: sn, x: sn.getPositionX(), y: sn.getPositionY(), k: sn.getScale() }); sn.setOpacity(0); }
        var capsN = SR ? starN.slice(3) : [];
        for (var ci = 0; ci < capsN.length; ci++) capsN[ci].setOpacity(0);
        for (var ri = 0; ri < rwN.length; ri++) rwN[ri].setOpacity(0);
        bn.node.setVisible(false); bn.on = false;
        if (bx) { bx.node.setVisible(false); bx.on = false; halo.setVisible(false); }
        var stTxt = MNText.fmt(T.solvedIn, MNText.clock(B.sec));
        setAll(st, MNText.fmt(T.solvedIn, MNText.clock(0)));      // đếm lên từ 0:00 ở mốc 0,95
        at(0.15, function () {
            big.runAction(cc.spawn(cc.fadeIn(0.12), cc.moveTo(0.38, cc.p(big.getPositionX(), bigY)).easing(cc.easeBackOut()), cc.scaleTo(0.38, bK).easing(cc.easeBackOut())));
            frame.runAction(cc.spawn(cc.fadeIn(0.12), cc.moveTo(0.38, cc.p(frame.getPositionX(), frY)).easing(cc.easeBackOut()), cc.scaleTo(0.38, fK).easing(cc.easeBackOut())));
            ar.runAction(cc.spawn(cc.fadeTo(0.3, 200), cc.scaleTo(0.45, arK).easing(cc.easeBackOut())));
            ar.runAction(cc.repeatForever(cc.rotateBy(18, 360)));
            MNSound.play('select', 1.2);
        });
        at(0.6, function () {
            gu.setScale(guK * 3); gu.setOpacity(0);
            gu.runAction(cc.sequence(cc.spawn(cc.fadeIn(0.06), cc.scaleTo(0.14, guK * 0.92).easing(cc.easeIn(2.5))),
                cc.callFunc(function () {
                    MNSound.play('place', 0.55); MNSound.play('pin', 0.85);
                    if (B._buzz) B._buzz(55);
                    MNUi.Fx.shake(big); MNUi.Fx.shake(frame);
                    var bxp = p.box.getPositionX(), byp = p.box.getPositionY();
                    p.box.runAction(cc.sequence(cc.moveTo(0.04, cc.p(bxp - 8, byp + 5)), cc.moveTo(0.04, cc.p(bxp + 8, byp - 4)), cc.moveTo(0.04, cc.p(bxp - 4, byp + 2)), cc.moveTo(0.04, cc.p(bxp, byp))));
                    var pf = p.art('fx_ring', 117 * K * 1.4, gu.getPositionX(), gu.getPositionY(), 6), pk = pf.getScale();
                    pf.setScale(pk * 0.5); pf.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.35, pk * 1.3), cc.fadeOut(0.35)), cc.removeSelf()));
                }),
                cc.scaleTo(0.14, guK).easing(cc.easeBackOut())));
        });
        at(0.8, function () {
            // pháo hoa (kit Codex fx_fw1..3 nếu có) quanh đầu khung + lấp lánh quanh chân dung + pháo giấy
            // anh 15/12 "tiếng pháo hoa lộp bộp kêu cùng effect pháo": 3 đợt (5 / 4 / 3 quả, đợt sau +1,0 / +1,9 s), mỗi quả 1 tiếng nổ
            // đúng lúc bung (s_fw0 / s_fw1 xen kẽ, cao độ lệch 0,88..1,15 cho khỏi đều), cùng tiếng win dài 3 s
            var FW = [[X(110), Y(230), 'fx_fw1', 0], [X(510), Y(210), 'fx_fw2', 0.12], [X(300), Y(150), 'fx_fw3', 0.24], [X(80), Y(430), 'fx_fw2', 0.36], [X(540), Y(420), 'fx_fw1', 0.48],
                      [X(80), Y(300), 'fx_fw3', 1.0], [X(530), Y(320), 'fx_fw1', 1.14], [X(200), Y(170), 'fx_fw2', 1.28], [X(420), Y(160), 'fx_fw3', 1.4],
                      [X(110), Y(230), 'fx_fw2', 1.9], [X(510), Y(210), 'fx_fw3', 2.05], [X(300), Y(150), 'fx_fw1', 2.2]];
            for (var k = 0; k < FW.length; k++) (function (f) {
                if (!MNArt.has(f[2])) return;
                var fw = p.art(f[2], 300, f[0], f[1], 11), fk = fw.getScale();
                fw.setScale(fk * 0.2); fw.setOpacity(0);
                if (fw.setBlendFunc) fw.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
                fw.runAction(cc.sequence(cc.delayTime(f[3]), cc.callFunc(function () { MNSound.play('fw', 0.88 + Math.random() * 0.27); }),
                    cc.spawn(cc.fadeIn(0.08), cc.scaleTo(0.5, fk).easing(cc.easeSineOut())), cc.fadeOut(0.45), cc.removeSelf()));
            })(FW[k]);
            MNUi.Fx.sparkle(p.box, 0, Y(371.5), 230, 12, 8, 0);
            startConfetti();
        });
        at(0.95, function () {
            st.setVisible(true);
            MNUi.Fx.countUp(p.layer, st, 0, Math.floor(B.sec), 0.45, function (v) { return MNText.fmt(T.solvedIn, MNText.clock(v)); }, 0);
            p.layer.runAction(cc.sequence(cc.delayTime(0.5), cc.callFunc(function () { setAll(st, stTxt); MNUi.Fx.squash(tpill); })));
        });
        if (SR) for (var sj2 = 0; sj2 < 3; sj2++) (function (q, k) {
            at(1.15 + k * 0.17, function () {
                // sao bay từ chân dung vào chỗ, nảy + tiếng cao dần; chú thích hiện theo
                q.n.setPosition(X(303.5), Y(371.5)); q.n.setScale(q.k * 0.3); q.n.setOpacity(255);
                q.n.runAction(cc.sequence(cc.spawn(cc.moveTo(0.26, cc.p(q.x, q.y)).easing(cc.easeSineOut()), cc.scaleTo(0.26, q.k * 1.3)),
                    cc.callFunc(function () { MNSound.play('coin', 1.2 + 0.15 * k); MNUi.Fx.sparkle(p.box, q.x, q.y, 70, 4, 7, 0); }),
                    cc.scaleTo(0.16, q.k).easing(cc.easeBackOut())));
                if (capsN[k]) capsN[k].runAction(cc.sequence(cc.delayTime(0.2), cc.fadeIn(0.15)));
                if (k === 2) for (var e = 3; e < capsN.length; e++) capsN[e].runAction(cc.sequence(cc.delayTime(0.3), cc.fadeIn(0.15)));
            });
        })(stars0[sj2], sj2);
        at(1.6, function () {
            for (var k = 0; k < rwN.length; k++) { rwN[k].setOpacity(255); MNUi.Fx.popIn(rwN[k], 0, undefined, 0.7); }
            if (cl) { var ck = cl.getScale(); cl.runAction(cc.sequence(cc.delayTime(0.15), cc.scaleTo(0.1, ck * 1.3).easing(cc.easeSineOut()), cc.scaleTo(0.18, ck).easing(cc.easeBackOut()))); }
            if (coins) MNSound.play('coin');
        });
        at(1.85, function () {
            bn.node.setVisible(true); bn.on = true;
            MNUi.Fx.popIn(bn.node, 0, undefined, 0.5);
            shine(nn, 0.3);
            if (bx) {
                bx.node.setVisible(true); bx.on = true; halo.setVisible(true);
                MNUi.Fx.popIn(bx.node, 0, undefined, 0.5); MNUi.Fx.popIn(halo, 0, undefined, 0.5);
                MNUi.Fx.breathe(bx.node, 0.045, 1.2, 0.6); MNUi.Fx.breathe(halo, 0.045, 1.2, 0.6);
                shine(gn, 0.45);
                p.layer.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1.6), cc.callFunc(function () {
                    if (!bx.used && bx.node.isVisible()) MNUi.Fx.sparkle(p.box, X(309), YB(742.5), 380, 5, 20, 0.5);
                }))));
            } else MNUi.Fx.breathe(bn.node, 0.04, 1.4, 0.6);
        });
        at(2.2, function () { doneIntro = true; });
        // chạy theo mốc; chạm = tua: chạy hết các mốc còn lại ngay (hiệu ứng ngắn tự chạy nốt)
        var tl = [], tPrev = 0;
        for (var ti = 0; ti < TL.length; ti++) { (function (e) { tl.push(cc.delayTime(e.t - tPrev)); tl.push(cc.callFunc(function () { e.done = true; e.f(); })); })(TL[ti]); tPrev = TL[ti].t; }
        var tlAct = cc.sequence(tl);
        p.layer.runAction(tlAct);
        p.skipIntro = function () {
            if (doneIntro) return false;
            p.layer.stopAction(tlAct);
            for (var k = 0; k < TL.length; k++) if (!TL[k].done) { TL[k].done = true; TL[k].f(); }
            return true;
        };
        p.onTouch = function (phase) { if (phase === 'began' && !doneIntro) { p.skipIntro(); return true; } return !doneIntro; };
        MNUi.Fx.popIn(q1, 0.16); MNUi.Fx.popIn(q2, 0.19); MNUi.Fx.popIn(q3, 0.22);
        MNUi.Fx.bob(q1, 14, 2.2, 1.0); MNUi.Fx.bob(q2, 12, 2.6, 1.1); MNUi.Fx.bob(q3, 10, 2.4, 1.2);
        p.x2 = bx;
        p.core = [pan, rib, t1, st, tpill];      // harness: có mặt ngay khung đầu (khung + ruy băng + câu + giờ)
        p.intro = { big: big, gu: gu, bn: bn, stars: stars0, end: 2.2 };
        p.next = bn;
        p.timeTx = [st, tpill];
        var cf = [[X(92), Y(240), 300], [X(528), Y(250), 280], [X(70), Y(560), 220], [X(540), Y(520), 240]], cfN = [];
        for (var i = 0; i < cf.length; i++) { var c = p.art('c_confetti', cf[i][2], cf[i][0], cf[i][1], 1); c.setOpacity(0); c.setRotation(i * 37); cfN.push(c); }
        var cfOn = false;
        function startConfetti() {
            if (cfOn) return; cfOn = true;
            for (var i = 0; i < cfN.length; i++) (function (c, x0, y0, d) {
                // pháo giấy bay mãi quanh khung như PA1 (rơi chậm, mờ dần, về chỗ cũ rơi lại), lệch nhịp từng chùm
                c.runAction(cc.repeatForever(cc.sequence(cc.callFunc(function () { c.setPosition(x0, y0); c.setOpacity(0); }), cc.delayTime(d),
                    cc.fadeIn(0.25), cc.spawn(cc.moveBy(2.8, cc.p(0, -140)), cc.rotateBy(2.8, 25)), cc.fadeOut(0.5))));
            })(cfN[i], cf[i][0], cf[i][1], i * 0.12);
        }
        return p;
    }

    // ---------------------------------------------------------------- NOT QUITE (kit t6, cùng kiểu CASE SOLVED)
    /** Chữ ẢNH (anh 01/12, như khay): EN cắt thẳng từ mockup (cut_tx.py), VI Codex vẽ cùng kiểu; [hàng trên, hàng dưới] thân chữ
     *  (bỏ dấu) trong ảnh để 2 thứ tiếng cao thân bằng nhau. capH = cao thân chữ EN (px mockup), (dx, dy) = tâm thân so với tâm nút. */
    var TXCAP = { c_tx_nq: [10, 95], c_tx_nq_vi: [40, 157], c_tx_keep: [4, 45], c_tx_keep_vi: [44, 138], c_tx_hint: [4, 38], c_tx_hint_vi: [30, 109],
                  c_tx_htp: [4, 67], c_tx_htp_vi: [45, 180], c_tx_back: [5, 56], c_tx_back_vi: [6, 93], c_tx_next: [4, 55], c_tx_next_vi: [45, 137],
                  c_tx_start: [6, 101], c_tx_start_vi: [49, 142],
                  c_tx_claim: [10, 128], c_tx_claim_vi: [37, 154], c_tx_nextc: [8, 110], c_tx_nextc_vi: [50, 155] };      // claim / nextc: bản nét Codex 02/12 (tools/mn/cut_svtx.py)
    function txImg(par, name, capH, dx, dy, maxW) {
        var key = name;      // VI dùng ảnh chữ EN (anh 03/12)
        var sp = MNArt.sprite(name), cs = sp.getContentSize(), cap = TXCAP[key] || [0, cs.height];
        var k = Math.min(capH / (cap[1] - cap[0]), maxW / cs.width);
        var ns = par._bs || [1, 1], pcs = par.getContentSize();
        sp.setScale(k / ns[0], k / ns[1]);
        sp.setPosition(pcs.width / 2 + dx / ns[0], pcs.height / 2 + (dy + ((cap[0] + cap[1]) / 2 - cs.height / 2) * k) / ns[1]);
        // tâm thân chữ (mực thật) so với vị trí sprite, đv của cha - harness đo tiêu đề chữ ảnh; ngang: chữ ảnh cắt sát mực, mực giữa
        // ảnh (c_tx_htp 3..615 / 618, _vi 7..937 / 944; c_tx_nq 4..553 / 557, _vi 5..724 / 729)
        sp._ink = { dx: 0, dy: (cs.height / 2 - (cap[0] + cap[1]) / 2) * k / ns[1] };
        par.addChild(sp, 3);
        return sp;
    }

    /**
     * NOT QUITE theo mockup s5c (meas/s5c_wrong_1080.png, 1080 x 1920 - anh 01/12 "ghép lại GIỐNG HỆT s5c"): kit Codex tách lớp từ
     * s5c (c_nq_*: khung giấy kem viền vàng có hoa văn, ruy băng đỏ rượu, vòng vàng chân dung, bảng tên, nút xanh / vàng, icon
     * video). Toạ độ = px s5c đo bằng script (quét viền vàng / mặt nạ màu / khớp mảnh: manor-art/t6), gốc hộp = (540, 590)
     * = tâm khối Hale..đáy khung. Chân dung tròn = ảnh vuông b_p_* cắt khuôn tròn (ClippingNode drawPoly 40 cạnh, không drawDot).
     */
    function wrong(B, ok, res) {
        var P = B.P, T = MNText.T, YC = 590, n = P.chars.length;
        var X = function (mx) { return mx - 540; }, Y = function (my) { return YC - my; };
        var p = new MNUi.Pop(B, 1040, 1060, { panel: false, dim: 150 });
        var pw = p.art('c_nq_panel', 1069.8, X(539.6), Y(694.5), 1, 896.8);
        var hale = p.art('hale_peek', 440, X(540), Y(261), 2);
        var rib = new cc.Node();
        rib.setCascadeOpacityEnabled(true);
        var rs = MNArt.sprite('c_nq_rib', 853);
        rib.addChild(rs, 0);
        var ttl = txImg(rib, 'c_tx_nq', 85, 0, 0, 600);
        txToSlot(ttl, rs, 'c_nq_rib');      // anh 03/12 "title giữa slot": chữ cong theo ruy băng, tâm trung bình = tâm lòng đỏ
        ttl._title = true; rs._titlePlaque = { name: 'c_nq_rib', w: MNArt.w(rs), h: MNArt.h(rs), cap: 0, sprite: true };
        p.add(rib, X(537), Y(443.5), 9);
        // s5c: cả câu đậm (Merriweather Black) navy, 2 dòng căn giữa
        var t = MNArt.label(MNText.fmt(T.wrongSub, ok, n).replace(/\*/g, ''), 50.5, cc.color(12, 18, 44), { font: 'black', w: 740 });
        MNArt.fit(t, 860, 122);
        p.add(t, X(540), Y(587), 5);
        var row = new cc.Node();
        row.setCascadeOpacityEnabled(true);
        p.box.addChild(row, 5);
        var pitch = Math.min(163.2, 980 / n), groups = [];
        for (var i = 0; i < n; i++) {
            var x = X(540) + (i - (n - 1) / 2) * pitch, ch = P.chars[i], k = pitch / 163.2, py = Y(742), g = [];
            var cn = new cc.Node();
            var po = MNArt.sprite(MNArt.square(ch), 140 * k);
            var clip = null;
            if (typeof cc.ClippingNode === 'function' && typeof cc.DrawNode === 'function') {
                var st = new cc.DrawNode(), pts = [], R = 66 * k;
                for (var a = 0; a < 40; a++) pts.push(cc.p(Math.cos(a / 40 * Math.PI * 2) * R, Math.sin(a / 40 * Math.PI * 2) * R));
                st.drawPoly(pts, cc.color(255, 255, 255, 255), 0, cc.color(255, 255, 255, 255));
                clip = new cc.ClippingNode(st);
                clip._clipCircle = [0, 0, R];
                clip.addChild(po);
                clip.setPosition(x, py);
                row.addChild(clip, 1);
            } else { po.setPosition(x, py); row.addChild(po, 1); }
            var ring = MNArt.sprite('c_nq_ring', 171.6 * k);
            ring.setPosition(x, py);
            row.addChild(ring, 2);
            // nhãn chữ s5c: đĩa kem viền vàng (c_nq_tag ghép từ kit), chữ đen
            var tg = new cc.Node();
            tg.setCascadeOpacityEnabled(true);
            tg.addChild(MNArt.sprite('c_nq_tag', 58 * k), 0);
            var tl = MNArt.label(ch.L, Math.round(44 * k), cc.color(12, 14, 24), { font: 'black' });
            tl.setPosition(0, 1);
            tg.addChild(tl, 1);
            tg.setPosition(x + 1.5 * k, Y(742 + 90 * k));
            row.addChild(tg, 3);
            var pl = MNArt.sprite('c_nq_plate', 150 * k);
            pl.setPosition(x + 2 * k, Y(742 + 145 * k));
            row.addChild(pl, 2);
            var nm = MNText.who(ch.name), sp1 = nm.lastIndexOf(' '), str = sp1 > 0 && nm.length > 8 ? nm.slice(0, sp1) + '\n' + nm.slice(sp1 + 1) : nm;
            var nl = MNArt.label(str, 29, cc.color(12, 18, 44), { font: 'black' });
            MNArt.fit(nl, 128 * k, 56);
            nl.setPosition(x + 2 * k, Y(742 + 145 * k));
            row.addChild(nl, 3);
            g.push(clip || po, ring, tg, pl, nl);
            if (res && res[i] !== undefined) {
                var mk = MNArt.sprite(res[i] ? 'c_tick' : 'c_cross', 54 * k);
                mk.setPosition(x + 53.5 * k, Y(742 + 53 * k));
                row.addChild(mk, 4);
                g.push(mk);
            }
            groups.push(g);
        }
        var bk = p.button('c_nq_btn_g', 476, X(297), Y(1004), '', function () { p.closeFx(); }, { h: 140.8 });
        txImg(bk.node, 'c_tx_keep', 41, 4.5, 4.5, 380);
        var ad = false;      // 07/12: hết lượt thì USE HINT mở popup khiên / video (hintBuy) - không còn icon video riêng trên nút
        var bh = p.button('c_nq_btn_y', 495.6, X(788.5), Y(1011.5), '', function () { p.closeFx(function () { B.useHint(); }); },
            { h: 140.8, icon: 'b_bulb2', iconW: 104, iconX: 613 - 788.5, iconY: -4 });
        txImg(bh.node, 'c_tx_hint', 34, ad ? -16 : 20, 10.5, ad ? 245 : 300);
        if (ad) {
            var vd = MNArt.sprite('c_nq_video', 80);
            var ncs = bh.node.getContentSize(), ns = bh.node._bs;
            vd.setScale(vd.getScaleX() / ns[0], vd.getScaleY() / ns[1]);
            vd.setPosition(ncs.width / 2 + (952 - 788.5) / ns[0], ncs.height / 2 + 9 / ns[1]);
            bh.node.addChild(vd, 4);
        }
        p.place(Y(60), Y(1114)); p.centerVis();      // anh 03/12: Hale ló trên tấm là 1 phần khối -> canh theo hình thật
        // chạm ngoài (ngoài khung + Hale) = KEEP TRYING (anh 07/12); trong khung để nút xử lý
        var nqDown = null, nqOut = function (x, y) { return Math.abs(x - X(539.6)) > 535 || y > Y(60) || y < Y(1114); };
        p.onTouch = function (phase, x, y) {
            if (phase === 'began') { nqDown = nqOut(x, y); return nqDown; }
            if (nqDown && phase === 'ended') { nqDown = null; if (nqOut(x, y)) p.closeFx(); return true; }
            return !!nqDown;
        };
        p.open();
        MNUi.Fx.slideIn(hale, 0.1, 0, -160);
        MNUi.Fx.dropIn(rib, 0.05, 200);
        MNUi.Fx.popIn(t, 0.3);
        revealRow(groups, 0.4);
        MNUi.Fx.popIn(bk.node, 0.9); MNUi.Fx.popIn(bh.node, 1.0);
        MNUi.Fx.breathe(bh.node, 0.035, 1.4, 1.4);
        return p;
    }

    // ---------------------------------------------------------------- hết gợi ý: video hoặc 3 khiên
    /**
     * Anh 08/12 ("popup thì có câu dẫn và 2 btn video và use 3 + icon khiên, ko cần slot khiên phía trên, vẽ lại cho đẹp và gọn"):
     * hết lượt gợi ý (vụ / thưởng / kho; bóng đèn mang dấu cộng xanh c_hb_plus) -> popup kit Codex 08/12 (manor-art/hb2): khung gọn
     * c_hb_frame (ruy băng OUT OF HINTS! vẽ liền), câu dẫn hbAsk, 2 nút vẽ liền chữ: c_hb_btn_v [▶ FREE] | c_hb_btn_s [khiên USE 3] (anh 08/12: FREE cùng cỡ chữ USE 3, Codex hb3).
     * 1 gợi ý = HB_COST (3) khiên. Thiếu khiên: nút khiên xám (120 / 170), chạm = tiếng sai + nút rung, không trừ. Dùng khiên: -3
     * (MNSave.addShields, flush), 3 khiên bay cong lần lượt từ icon nút tới bóng đèn, popup thu, bóng đèn nảy -> gợi ý nguồn 'shield'.
     * Video: popup thu -> rewarded như cũ. Chạm ngoài / Back = đóng.
     * Số đo kit (px ảnh, tools: scratchpad hb2_cut.py): c_hb_frame 1008 x 848, mặt giấy y 246..742, x 122..888; chữ ruy băng lệch mặt
     * đỏ -3 px (vẽ liền); nút 528 x 237 / 236, chữ hoa cao 56 / 57 px, chân chữ so với tâm nút 29,5 / 29 px (lệch 0,3 đv).
     */
    var HB_COST = 3, HB = { FW: 920, IW: 1008, IH: 848, FACE: [246, 742, 122, 888], RIB: 242, PBOT: 770, SIDE: 698, BW: 310, FACEK: 0.6, GAP: 94, INK: 7 };
    function hintBuy(B) {
        var T = MNText.T, NAVY = cc.color(12, 18, 44), sh = MNSave.get().shields | 0, can = sh >= HB_COST;
        var k = HB.FW / HB.IW, FH = HB.IH * k;
        var fy = function (py) { return (HB.IH / 2 - py) * k; }, fx = function (px) { return (px - HB.IW / 2) * k; };
        var fTop = fy(HB.FACE[0]), fBot = fy(HB.FACE[1]), fL = fx(HB.FACE[2]), fR = fx(HB.FACE[3]);
        var p = new MNUi.Pop(B, HB.FW, FH, { panel: false, dim: 150 });
        p._hb = true;
        var fr = p.art('c_hb_frame', HB.FW, 0, 0, 1);
        fr._titlePlaque = { name: 'c_hb_frame', baked: true };
        // câu dẫn: nửa trên mặt giấy; 2 nút: nửa dưới (cách đáy mặt giấy = cách câu)
        // khối (câu + 2 nút) giữa DỌC vùng giấy thật (đo ảnh + đo lại trên màn: đáy ruy băng cột giữa RIB 242 -> mép trong đáy giấy PBOT 770 px
        // ngoài hoa văn giữa đáy; em main
        // 08/12 "khối lệch lên"): đỉnh khối = đỉnh mực câu (hộp nhãn - INK), đáy khối = đáy MẶT nút (mặt = FACEK x cao ảnh nút, không tính
        // hoa văn trên / dưới); khe câu <-> mặt nút GAP giữ như bản trước. Đầu nút: giấy dưới đó còn tới SIDE px (xoắn góc) - harness đo.
        var bh = HB.BW * 236.5 / 528, faceH = bh * HB.FACEK;
        var ask = MNArt.label(T.hbAsk, 42, NAVY, { font: 'black' });      // xuống dòng cố định trong hbAsk, dài thì co đều
        MNArt.fit(ask, fR - fL - 30, 130);
        var ah = MNArt.h(ask), tot = (ah - HB.INK) + HB.GAP + faceH, mid = (fy(HB.RIB) + fy(HB.PBOT)) / 2, top = mid + tot / 2;
        var yA = top + HB.INK - ah / 2, yB = top - (ah - HB.INK) - HB.GAP - faceH / 2;
        p.add(ask, 0, yA, 5);
        var gap = 24, xs = HB.BW / 2 + gap / 2;
        var bv = p.button('c_hb_btn_v', HB.BW, -xs, yB, '', function () { video(); });
        var bs = p.button('c_hb_btn_s', HB.BW, xs, yB, '', function () { spend(); });
        if (!can) {
            bs.sound = 'wrong';
            bs.node.setCascadeColorEnabled(true); bs.node.setColor(cc.color(120, 120, 120));
            bs.node.setCascadeOpacityEnabled(true); bs.node.setOpacity(170);
        }
        var busy = false;
        p._hbParts = { use: bs, video: bv, ask: ask, frame: fr, can: can, cost: HB_COST, face: [fL, fR, fBot, fTop], rib: fy(HB.RIB), pbot: fy(HB.PBOT), side: fy(HB.SIDE), faceH: faceH, ink: HB.INK };
        var spend = function () {
            if (busy) return;
            if (!can) {
                var n = bs.node; n.stopActionByTag(79); n.setPosition(bs.x, bs.y);
                var sh1 = cc.sequence(cc.moveBy(0.05, cc.p(10, 0)), cc.moveBy(0.1, cc.p(-20, 0)), cc.moveBy(0.05, cc.p(10, 0)));
                sh1.setTag(79); n.runAction(sh1);
                return;
            }
            busy = true; bs.on = false; bv.on = false;
            MNSave.addShields(-HB_COST);
            // 3 khiên bay: từ icon khiên trên nút (1/4 trái nút) tới bóng đèn, cách nhau 0,08 s
            var hb = B.hintBtn && B.hintBtn.node;
            var w0 = p.box.convertToWorldSpace(cc.p(bs.x - HB.BW * 0.29, bs.y + 2));
            var w1 = hb ? hb.getParent().convertToWorldSpace(hb.getPosition()) : cc.p(B.W / 2, B.H * 0.1);
            var a = B.st.convertToNodeSpace(w0), z = B.st.convertToNodeSpace(w1), left = HB_COST;
            B._hbFly = [];
            for (var i = 0; i < HB_COST; i++) (function (i) {
                var f = MNArt.sprite('c_sv_shield', 0, 64 * p.fit), fs = f.getScale();
                f.setPosition(a); f._ghost = true; f.setScale(0.01);
                B.st.addChild(f, 5000);
                B._hbFly.push(f);
                var mid = cc.p((a.x + z.x) / 2 + (i - 1) * 90 + (a.x > z.x ? 120 : -120), Math.max(a.y, z.y) + 110 + i * 30);
                f.runAction(cc.sequence(cc.delayTime(i * 0.08), cc.scaleTo(0.08, fs * 1.25),
                    cc.spawn(cc.bezierTo(0.48, [a, mid, z]).easing(cc.easeSineInOut()), cc.scaleTo(0.48, fs * 0.6)),
                    cc.callFunc(function () {
                        f.removeFromParent(true);
                        if (hb) MNUi.Fx.squash(hb);
                        if (--left === 0) { B._hbFly = null; MNSound.play('coin'); B._doHint(false, 'shield'); }
                    })));
            })(i);
            p.layer.runAction(cc.sequence(cc.delayTime(0.3), cc.callFunc(function () { p.closeFx(); })));
        };
        var video = function () {
            if (busy) return;
            busy = true; bs.on = false; bv.on = false;
            p.closeFx(function () {
                MNAds.rewarded('hint', function (ok) {
                    if (ok) B._doHint(false);
                    else toast(B, T.noVideo);
                });
            });
        };
        // chạm ngoài khung = đóng; trong khung để nút xử lý
        var down = null, out = function (x, y) { return Math.abs(x) > HB.FW / 2 || Math.abs(y) > FH / 2; };
        p.onTouch = function (phase, x, y) {
            if (busy) return true;
            if (phase === 'began') { down = out(x, y); return down; }
            if (down && phase === 'ended') { down = null; if (out(x, y)) p.closeFx(); return true; }
            return !!down;
        };
        p.onBack = function () { if (!busy) p.closeFx(); };
        p.centerVis();
        p.open();
        MNUi.Fx.popIn(ask, 0.15);
        MNUi.Fx.popIn(bv.node, 0.25); MNUi.Fx.popIn(bs.node, 0.32);
        MNUi.Fx.breathe(can ? bs.node : bv.node, 0.035, 1.4, 0.9);
        return p;
    }

    // ---------------------------------------------------------------- dải gợi ý (không chặn bàn; chạm bất kỳ là tắt)
    /**
     * Dải giấy kem mảnh Codex (hint_strip 1431 x 205: bóng đèn + vạch vàng chiếm 23 % trái) đặt ở chỗ KHÔNG che thông tin:
     *   1) thế chỗ ruy băng SUSPECTS (giữa khung bàn và hàng thẻ) khi dải rộng >= 900 vẫn vừa khe;
     *   2) không thì nằm đè thanh đáy, thu cho lọt trong thanh (chỉ có nút; chạm đâu cũng tắt dải và chạm vẫn tác dụng).
     * Không tối màn. cols = màu các đoạn đậm (tên người theo màu người), info.who = người được nhắc (thẻ không bị che).
     */
    var STRIP_AR = 1431 / 205;
    /**
     * Vùng chữ của dải (anh 07/12 "câu thông báo bị sát vạch trái, nên căn giữa khoảng trống bên phải, chú ý xuống dòng nếu dài"):
     * đo trên hint_strip.webp - vạch vàng đứng hết ở x 320 px, mép trong phải (vạch nâu viền) 1411 px, lề đều 28 px mỗi bên;
     * mặt giấy y 20..186 px. Câu canh giữa (ngang + dọc) vùng này, mỗi dòng canh giữa, tối đa 3 dòng; dài thì lùi cỡ, không dưới 20.
     */
    var STRIP_TX = [349 / 1431, 1383 / 1431], STRIP_TY = [20 / 205, 186 / 205], STRIP_MIN = 20;
    function stripText(n, w, text, cols, fs0, lhK) {
        var h = w / STRIP_AR, x0 = -w / 2 + w * STRIP_TX[0], x1 = -w / 2 + w * STRIP_TX[1], tw = x1 - x0;
        var yT = h / 2 - h * STRIP_TY[0], yB = h / 2 - h * STRIP_TY[1], th = (yT - yB) * 0.88, fs = fs0, lb;
        for (;;) {
            lb = MNArt.rich(text, fs, C.navy, tw, lhK, { keep: true, cols: cols || [], center: true });
            if ((lb.getContentSize().height <= th && lb._lines <= 3) || fs <= STRIP_MIN) break;
            fs -= 1;
        }
        lb.setAnchorPoint(0.5, 0.5);
        // 1 dòng: tâm chữ hoa vào giữa mặt (capDy); nhiều dòng: tâm khối
        lb.setPosition((x0 + x1) / 2, (yT + yB) / 2 - (lb._lines === 1 ? capDy('reg', fs) : 0));
        n.addChild(lb, 1);
        n._tbox = { x0: x0, x1: x1, y0: yB, y1: yT };
        n._fs = fs;
        n._lines = lb._lines;
        n._lb = lb;
        return lb;
    }
    function hintCard(B, text, cols, info) {
        hideHint(B);
        var n = new cc.Node(), bd = B.band, w = 1040, cy, inBand = false;
        n.setCascadeOpacityEnabled(true);
        if (bd && bd.hi - bd.lo > 0) {
            var wb = Math.min(1040, (bd.hi - bd.lo + 8) * STRIP_AR);
            if (wb >= 900) { w = wb; cy = (bd.hi + bd.lo) / 2; inBand = true; }
        }
        // không vừa khe: nằm đè thanh đáy (thanh PA1 cao 132: dải thu cho lọt hẳn trong thanh, không lấn vùng thẻ)
        if (!inBand) { cy = B.toolY; w = Math.min(1040, ((B.trayH || 132) - 4) * STRIP_AR); }
        var h = w / STRIP_AR;
        n.setPosition(B.OX + 540, cy);
        B.st.addChild(n, 900);
        n.addChild(MNArt.sprite('hint_strip', w), 0);
        // chữ giữa vùng trống bên phải vạch vàng, xuống dòng (<= 3), cỡ 30 lùi tới 20 (stripText)
        var lb = stripText(n, w, text, cols, 30, 1.12);
        if (inBand && B.ribN) for (var i = 0; i < B.ribN.length; i++) B.ribN[i].setVisible(false);
        MNUi.Fx.popIn(n, 0, 1, 0.8);
        n.runAction(cc.sequence(cc.delayTime(9), cc.callFunc(function () { hideHint(B); })));
        n._rect = { x0: B.OX + 540 - w / 2, x1: B.OX + 540 + w / 2, y0: cy - h / 2, y1: cy + h / 2 };
        n._inBand = inBand;
        n._info = info || {};
        n._text = text;
        B._hintOv = n;
        return n;
    }

    /** Tắt dải gợi ý; trả true nếu (x, y) nằm trên dải (để lượt chạm đó chỉ tắt dải). */
    function hideHint(B, x, y) {
        var n = B._hintOv, hit = false;
        B._hintOv = null;
        if (n && n._rect && x !== undefined) hit = x >= n._rect.x0 && x <= n._rect.x1 && y >= n._rect.y0 && y <= n._rect.y1;
        if (n && n.getParent()) n.removeFromParent(true);
        if (B.ribN) for (var i = 0; i < B.ribN.length; i++) B.ribN[i].setVisible(true);
        return hit;
    }

    /** Dải nhắc nhỏ trên bàn (ô bị loại, anh 01/12): giấy hint_strip ở dải giữa bàn và thẻ, chữ rich, tự mờ sau ~2 s. */
    function nudge(B, text) {
        // node tự gỡ (removeSelf) bị nhả trên JSB -> gọi getParent trên nó ném "Invalid Native Object": đánh dấu _gone trước khi gỡ
        if (B._nudge && !B._nudge._gone) { B._nudge._gone = true; B._nudge.removeFromParent(true); }
        var bd = B.band, w = 860, cy = bd && bd.hi - bd.lo > 30 ? (bd.hi + bd.lo) / 2 : B.toolY + 3;
        if (bd && bd.hi - bd.lo > 0) w = Math.min(960, Math.max(700, (bd.hi - bd.lo + 8) * STRIP_AR));
        var n = new cc.Node();
        n.setPosition(B.OX + 540, cy);
        B.st.addChild(n, 905);
        var bgS = MNArt.sprite('hint_strip', w), h = w / STRIP_AR;
        n.addChild(bgS, 0);
        var cols = [];
        var m = text.match(/\*([^*]+)\*/g) || [];
        for (var i = 0; i < m.length; i++) {
            var nm = m[i].slice(1, -1), col = null;
            for (var k = 0; k < B.N; k++) if (MNText.who(B.P.chars[k].name) === nm) col = MNArt.whoCol(B.P.chars[k].L);
            cols.push(col);
        }
        var lb = stripText(n, w, text, cols, 32, 1.12);          // cùng vùng chữ với dải gợi ý (không đè bóng đèn / vạch)
        B._nudge = n;
        var parts = [bgS].concat(lb.getChildren());
        for (i = 0; i < parts.length; i++) parts[i].runAction(cc.sequence(cc.delayTime(1.9), cc.fadeOut(0.3)));    // không trông cascade
        n.setScale(0.85);
        n.runAction(cc.sequence(cc.scaleTo(0.16, 1).easing(cc.easeBackOut()), cc.delayTime(2.1), cc.callFunc(function () { n._gone = true; }), cc.removeSelf()));
    }

    // ---------------------------------------------------------------- chữ báo nhanh
    function toast(owner, text) {
        if (owner._toast && !owner._toast._gone) { owner._toast._gone = true; owner._toast.removeFromParent(true); }
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        n.setPosition(owner.W / 2, owner.H * 0.52);
        owner.st.addChild(n, 2000);
        var lb = MNArt.label(text, 36, C.cream, { font: 'bold', w: 760 });
        // viên xanh slice3 (2 đầu giữ tỉ lệ, anh 07/12); chữ giữa MẶT viên (lòng xanh trong viền vàng, SLOT.btn_dark) - 1 dòng theo
        // tâm chữ hoa (capDy), nhiều dòng theo tâm khối
        var tw = Math.min(900, lb.getContentSize().width + 120), th = Math.max(110, lb.getContentSize().height + 60);
        var bg = slice3('btn_dark', tw, th, PILLCAP.btn_dark);
        bg._titlePlaque = { name: 'btn_dark', w: tw, h: th, cap: PILLCAP.btn_dark };
        n.addChild(bg, 0);
        var one = lb.getContentSize().height < 36 * 2;
        lb.setPosition(0, slotMid('btn_dark', tw, th, PILLCAP.btn_dark, -MNArt.w(lb) / 2, MNArt.w(lb) / 2) - (one ? capDy('bold', 36) : 0));
        lb._title = true; lb._fs = 36; lb._font = 'bold'; lb._multi = !one;
        n.addChild(lb, 1);
        owner._toast = n;
        MNUi.Fx.popIn(n, 0, 1, 0.7);
        n.runAction(cc.sequence(cc.delayTime(1.7), cc.fadeOut(0.3), cc.callFunc(function () { n._gone = true; }), cc.removeSelf()));
    }

    // ---------------------------------------------------------------- cài đặt
    /**
     * Cài đặt (anh 01/12 "ghép GIỐNG HỆT mockup"; sau đó "bỏ CLOSE xanh, X đỏ tròn ở góc"): mockup v2 Codex
     * xem/so/so_cai_dat_mockup_codex_v2.png (1024 x 1536). Kit Codex tách lớp từ mockup (c_set_*, khung c_set_panel, ruy băng
     * c_rib_set2 + bản VI), nút đóng = c_cross (kit t6). Toạ độ ĐO bằng script (manor-art/t6/match_kit.py khớp mảnh đa tỉ lệ +
     * quét viền vàng), K = 1080 / 1024, gốc = tâm THỊ GIÁC (đỉnh ruy băng 183 .. đáy khung 1208 px mockup) -> popup căn giữa màn.
     * Sảnh không có hàng Tự gạch X: bỏ hàng 3, khung ngắn 1 bước hàng, nút kéo lên theo. Chạm ngoài khung = đóng.
     */
    var SETP = [859, 765, 928, -2];      // khung c_set_panel (ảnh đủ): rộng, tâm y, cao, lệch x - px mockup (viền thấy: 100-920, 353-1208)
    function settings(owner, inBoard) {
        var T = MNText.T, S = MNSave.get().set, K = 1080 / 1024, YC = 695.5;
        var keys = ['sound', 'music'], names = [T.sound, T.music], icons = ['c_set_ic_sound', 'c_set_ic_music'];
        if (inBoard) { keys.push('autoX'); names.push(T.autoX); icons.push('c_set_ic_x'); }
        var M = function (mx) { return (mx - 512) * K; };                  // x mockup -> x hộp
        var STEP = 180 * K, cut = inBoard ? 0 : STEP, top = cut / 2;       // sảnh: khung ngắn 1 hàng, giữ cân giữa
        var N = function (my) { return (YC - my) * K - top; };             // phần trên (ruy băng, các hàng)
        var NB = function (my) { return (YC - my) * K + cut - top; };      // phần dưới các hàng (nút, đáy khung) kéo lên theo
        var H = (1208 - 183) * K - cut;
        var p = new MNUi.Pop(owner, 900, H + 40, { panel: false });
        // khung: đỉnh theo phần trên, đáy theo phần dưới
        var pTop = N(SETP[1] - SETP[2] / 2), pBot = NB(SETP[1] + SETP[2] / 2);
        p.art('c_set_panel', SETP[0] * K, M(512 + SETP[3]), (pTop + pBot) / 2, 1, pTop - pBot);
        p.art('c_rib_set2', 737 * K, M(509.5), N(305.5), 9);
        var RY = [513, 691, 872], IY = [515.5, 694.5, 876.5];
        for (var i = 0; i < keys.length; i++) {
            (function (k, name, ic, ry, iy, ri) {
                p.art('c_set_row', 706 * K, M(512), N(ry), 3);
                p.art(ic, 127 * K, M(264), N(iy), 5);
                p.art('c_set_div', 25 * 0.38 * K, M(348.5), N(iy), 5, 186 * 0.38 * K);
                // chữ hàng: Merriweather Black + nét dày 1 (mực mockup nhiều hơn font ~30 %), màu mực mockup đo trên ảnh;
                // cỡ theo bề ngang chữ từng hàng trên mockup (Sound 176 / Music 177 / Auto X 203 px); VI 60
                var fz = MNText.lang() === 'vi' ? 60 : [57.7, 59.3, 63][ri];
                var lb = MNArt.label(name, fz, cc.color(4, 8, 28), { font: 'black', thick: 1.05 });
                lb.setAnchorPoint(0, 0.5);
                MNArt.fit(lb, (M(722.5) - 214 / 2) - M(375) - 16, 0);
                p.add(lb, M(375), N(iy - 4), 6);
                var b = p.button(S[k] ? 'c_set_sw_on' : 'c_set_sw_off', 203 * K, M(722.5), N(iy), '', null, { sound: 'select' });
                b.cb = function () {
                    S[k] = !S[k];
                    MNSave.flush();
                    var nb = MNArt.sprite(S[k] ? 'c_set_sw_on' : 'c_set_sw_off', 203 * K);
                    nb.setPosition(b.x, b.y);
                    p.box.addChild(nb, 8);
                    b.node.removeFromParent(true);
                    b.node = nb;
                    nb._bs = [nb.getScaleX(), nb.getScaleY()];
                    if (k === 'music') MNSound.music(S.music, inBoard ? 'game' : 'lobby');
                    if (k === 'autoX' && owner.refresh) owner.refresh();
                };
            })(keys[i], names[i], icons[i], RY[i], IY[i], i);
        }
        p.button('c_set_btn', 638 * K, M(501), NB(1071.5), T.howToBtn, function () { p.closeFx(function () { tutorial(owner, null); }); },
            { size: 64, font: 'round', textW: 470 * K, outline: cc.color(20, 70, 30) });
        // X đỏ tròn góc trên phải (đè nửa ra ngoài viền), vùng chạm >= 48 dp: ảnh 134 đơn vị + đệm
        var bx = p.button('c_cross', 127 * K, M(896.5), N(410.5), '', function () { p.closeFx(); }, { sound: 'button', z: 12 });
        bx.w = Math.max(bx.w, 150); bx.h = Math.max(bx.h, 150);
        var half = SETP[0] * K / 2, down = null;
        p.onTouch = function (phase, x, y) {
            var out = Math.abs(x - M(512)) > half || y > N(183) || y < pBot;
            if (phase === 'began') { down = out; return out; }
            if (down && phase === 'ended' && out) { down = null; p.closeFx(); return true; }
            return !!down;
        };
        p.centerVis();          // anh 03/12: giữa vùng an toàn, không lấn hàng HUD
        p.open();
        return p;
    }

    /** Bẻ dòng tham lam theo bề ngang thật của nhãn (cùng font / cỡ). */
    function ruleLines(str, fz, maxW) {
        var words = str.split(' '), out = [], cur = '';
        for (var i = 0; i < words.length; i++) {
            var t = cur ? cur + ' ' + words[i] : words[i];
            if (cur && MNArt.label(t, fz, C.navy, { font: 'black' }).getContentSize().width > maxW) { out.push(cur); cur = words[i]; }
            else cur = t;
        }
        if (cur) out.push(cur);
        return out;
    }

    // ---------------------------------------------------------------- HOW TO PLAY (s4c), 4 trang, lần đầu tự mở
    function tutorial(owner, onDone) {
        var T = MNText.T, page = 0, PAGES = [T.tutA, T.tutB, T.tutC, T.tutD];
        var fit = Math.min(1, owner.TY / 1920, owner.W / 1080);
        var p = new MNUi.Pop(owner, 1080, 1920, { panel: false, dim: 255, closable: false, cy: owner.TY / 2 });
        p.fit = fit; p.box.setScale(fit);
        // màn hướng dẫn phủ kín màn -> không banner (luật portal); mở từ bàn thật thì ẩn, đóng thì gắn lại
        var inBoard = !!(owner._onBanner && !owner.tutorial);
        if (inBoard) { MNAds.detachBanner(owner); MNAds.hideBanner(); }
        var bg = MNArt.sprite('tut_bg');
        var cs = bg.getContentSize(), k = Math.max(owner.W / cs.width, owner.H / cs.height);
        bg.setScale(k);
        bg.setPosition(owner.W / 2, owner.H / 2);
        p.layer.addChild(bg, 0);
        // toạ độ đo trên mockup s4c (meas/s4c_tutorial_1080.png, 1080 x 1920, y xuống; tâm 960) - anh 01/12: ghép GIỐNG mockup:
        // khung xanh viền vàng ôm cả màn, logo trên cùng KHÔNG chạm tấm tiêu đề xanh, bóng thoại chữ gọn giữa mặt, nút to
        var Y = function (yd) { return 960 - yd; };
        var panel = p.art('c_htp_panel', 1000, 0, Y(1035), 1, 1740);
        var logo = p.art('logo', 340, 0, Y(76), 6);
        var rib = new cc.Node();
        rib.setCascadeOpacityEnabled(true);
        var plq = MNArt.sprite('c_htp_plaque', 820);
        rib.addChild(plq, 0);
        // chữ ẢNH tiêu đề: EN cắt từ s4c (tâm 545, 218), VI Codex cùng kiểu
        var ttl = txImg(rib, 'c_tx_htp', 63, 0, 0, 640);
        txToSlot(ttl, plq, 'c_htp_plaque');      // anh 03/12 "title giữa slot": giữa lòng xanh (trước lệch phải 5 đv như s4c)
        ttl._title = true; plq._titlePlaque = { name: 'c_htp_plaque', w: MNArt.w(plq), h: MNArt.h(plq), cap: 0, sprite: true };
        p.add(rib, 0, Y(217), 6);
        var demo = p.art('demo_board', 560, 0, Y(555), 5);
        var rows = [];
        var rules = [T.rule1, T.rule2, T.rule3];
        for (var i = 0; i < 3; i++) {
            var ry = Y(933 + i * 185);
            var rr = p.art('rule_row', 920, 0, ry, 5);
            // ô icon cắt thẳng từ s4c (cut_tile.py): tâm / bề ngang đo trên mockup
            var IC = [[209.5, 935.5, 177], [209, 1118, 180], [211, 1298, 180]][i];
            var ic = p.art('ic_rule' + (i + 1), IC[2], IC[0] - 540, Y(IC[1]), 6);
            // s4c: chữ 44 đậm, số "1." đứng riêng ở x 348, thân chữ thụt vào x 400 (dòng 2 thẳng hàng thân chữ dòng 1)
            var mt = /^(\d+\.)\s*(.*)$/.exec(rules[i]) || [null, '', rules[i]];
            // xuống dòng tay để giãn dòng 40 px như mockup (LabelTTF giãn ~1,2 cỡ chữ -> 3 dòng tràn hàng)
            // khối chữ nằm trọn mặt kem hàng luật (đo alpha rule_row: mặt y 16..160 / 177 -> 132 đv ở rộng 920), lề trên / dưới >= 12:
            // 2 dòng giữ cỡ 44 như mockup; 3 dòng (EN luật 2, VI) thu cỡ tới khi vừa (soát 02/12: dòng 3 chạm viền)
            var lt = new cc.Node(), lines, fz, FZ = [44, 40, 38, 36, 34];
            for (var fi = 0; fi < FZ.length; fi++) {
                fz = FZ[fi]; lines = ruleLines(mt[2], fz, 570);
                if ((lines.length - 1) * fz * 0.91 + fz * 1.05 <= 132 - 24) break;
            }
            lt.setCascadeOpacityEnabled(true);
            var pitch = fz * 0.91, h0 = (lines.length - 1) * pitch;
            for (var li = 0; li < lines.length; li++) {
                var ll = MNArt.label(lines[li], fz, C.navy, { font: 'black' });
                ll.setAnchorPoint(0, 0.5);
                ll.setPosition(0, h0 / 2 - li * pitch);
                lt.addChild(ll);
            }
            p.add(lt, 400 - 540, ry - 6, 6);
            var nl = p.text(mt[1], fz, 0, ry, C.navy, { font: 'black' });
            nl.setAnchorPoint(0, 0.5);
            nl.setPosition(348 - 540, ry - 6 + h0 / 2);
            rows.push([rr, ic, lt, nl]);
        }
        var hale = p.art('hale_full', 330, -335, Y(1600), 7);
        // bóng thoại tt_bubble 600 x 235: mặt kem (đo alpha) x 85..1037, y 20..422 / 1126 x 491 -> mặt 507 x 193, tâm lệch lên 12
        var BW = 600, BH = 235, BX = 165, BY = Y(1520);
        var bub = p.art('tt_bubble', BW, BX, BY, 6, BH);
        var faceW = BW * 952 / 1126, faceH = BH * 402 / 491, faceX = BX - BW * 2 / 1126, faceY = BY + BH * 24.5 / 491;
        var bt = p.text('', 40, faceX, faceY, C.navy, { font: 'black' });
        var dots = [];
        for (i = 0; i < 4; i++) dots.push(null);
        // nút mockup: BACK đỏ / NEXT xanh 406 x 120 tại x 293 / 789, y 1814
        // chữ nút là ẢNH có mũi tên tam giác (EN cắt từ s4c: ◀ BACK tâm 291.5, NEXT ▶ tâm 802.5, y 1812)
        var bb = p.button('c_btn_red', 410, -247, Y(1814), '', function () { if (page > 0) show(page - 1); else done(); });
        txImg(bb.node, 'c_tx_back', 51, 291.5 - 293, 2, 340);
        var bn = p.button('c_btn_green', 410, 249, Y(1814), '', function () { if (page < 3) show(page + 1); else done(); });
        txImg(bn.node, 'c_tx_next', 51, 802.5 - 789, 2, 340);
        var bs = p.button('c_btn_green', 410, 249, Y(1814), '', function () { done(); });
        txImg(bs.node, 'c_tx_start', 51, 802.5 - 789, 2, 340);
        // khung vàng giữ chấm trang (s4c: x 400..770, tâm 585, 1695)
        var dfr = p.art('c_dots_frame', 374, 45, Y(1695), 6);
        // anh 02/12 "logo game cho to hơn": logo chiếm khoảng trống trên tấm HOW TO PLAY - từ đỉnh tấm + 12 tới mép an toàn trên - 16,
        // cao 190..280 đv (rộng ~434..640; logo.webp 900 px nên không phóng mờ). Màn 16:9 thiếu chỗ thì co cả khối chút ít (~3 %)
        // cho logo đủ 190; khối đặt sát đáy (lề 10), dư thì chia đều trên / dưới. Logo không chạm tấm tiêu đề, không lấn tai thỏ.
        var plqTop = Y(217) + MNArt.h(plq) / 2, btmL = Y(1814) - bb.h / 2 - 12, LMIN = 190, LMAX = 280, LG = 12, TM = 16;
        var needTop = plqTop + LG + LMIN + TM, fit2 = Math.min(1, owner.W / 1080, (owner.TY - 20) / (needTop - btmL));
        var by0 = 10 - btmL * fit2;
        var lh = Math.min(LMAX, (owner.TY - TM * fit2 - by0) / fit2 - plqTop - LG);
        var extra = Math.max(0, (owner.TY - 20) - (plqTop + LG + lh + TM - btmL) * fit2);
        p.fit = fit2; p.box.setScale(fit2);
        p.box.setPosition(owner.W / 2, by0 + extra / 2);
        logo.setScale(lh / logo.getContentSize().height);
        logo.setPosition(0, plqTop + LG + lh / 2);
        logo._top = plqTop + LG + lh;
        p.blk = { top: plqTop + LG + lh + TM, bot: btmL - 10 / fit2 }; p.zone = [0, owner.TY];      // soát tâm khối (harness centreCheck)
        // anh 03/12 "cho giữa màn hình" (rà mọi popup): khung HOW TO PLAY cao gần hết màn, lệch xuống vài đv vì tấm khung lệch khối
        // chữ -> dời cả khối cho tâm HÌNH THẬT trùng tâm vùng an toàn, không tràn tai thỏ / banner
        var vb = p.visBounds();
        if (vb) {
            var by1 = p.box.getPositionY(), Bo = owner.B || 0, t1 = by1 + vb.top * fit2, b1 = by1 + vb.bot * fit2;
            // soát v134 (anh 03/12, mọi popup): vùng đặt [B + 12, TY - 12] (HOW TO PLAY phủ kín, HUD bị che), cao hơn thì co đều, tâm
            // khối thật = tâm vùng
            var lo = Bo + 12, hi = owner.TY - 12;
            if (t1 - b1 > hi - lo) {
                fit2 *= (hi - lo) / (t1 - b1); p.fit = fit2; p.box.setScale(fit2);
                t1 = by1 + vb.top * fit2; b1 = by1 + vb.bot * fit2;
            }
            var dy = (hi + lo) / 2 - (t1 + b1) / 2;
            p.box.setPositionY(by1 + dy);
        }
        function done() {
            MNSave.get().tut = true;
            MNSave.flush();
            p.closeFx(function () {
                if (inBoard && owner.getParent()) MNAds.attachBanner(owner, function (h) { owner._onBanner(h); });
                if (onDone) onDone();
            });
        }
        p.onBack = function () { if (page > 0) show(page - 1); else done(); };
        function show(k) {
            page = k;
            if (bt.getParent()) bt.removeFromParent(true);
            // chữ gọn giữa mặt kem, lề 26 / 18
            // cỡ to nhất (<= 48 như mockup) mà xuống dòng vừa mặt (bọc theo đúng cỡ, không co cả khối chữ nhỏ)
            for (var fz = 56; ; fz -= 3) {
                bt = p.text(PAGES[k], fz, faceX, faceY, C.navy, { font: 'black', w: faceW - 50 });
                if (bt.getContentSize().height <= faceH - 36 || fz <= 30) break;
                bt.removeFromParent(true);
            }
            MNArt.fit(bt, faceW - 50, faceH - 36);
            bt._face = [faceX, faceY, faceW, faceH];
            MNUi.Fx.popIn(bt, 0, undefined, 0.8);
            for (var d = 0; d < 4; d++) {
                if (dots[d] && dots[d].getParent()) dots[d].removeFromParent(true);
                dots[d] = p.art(d === k ? 'dot_on' : 'dot_off', d === k ? 30 : 23, 45.5 + (d - 1.5) * 47, Y(1696), 7);
            }
            bn.node.setVisible(k < 3); bn.on = k < 3;
            bs.node.setVisible(k === 3); bs.on = k === 3;
        }
        // anh 15/12 "nút dưới cùng bị scale nhỏ sẵn, chờ mãi mới zoom to": trước show(0) gọi SAU popIn -> bật hiện NEXT lúc còn co 1/2
        // (popIn ẩn + co chờ 1 s) => nút nhỏ đứng đó 1 s rồi mới phóng. Nay show(0) trước (chọn nút theo trang), popIn sau giữ nút ẩn tới
        // lượt; nút ra sớm (0,35 s) theo khung, không đợi hết hàng ô
        show(0);
        p.open();
        MNUi.Fx.popIn(panel, 0, undefined, 0.9);
        MNUi.Fx.dropIn(logo, 0.05, 200);
        MNUi.Fx.popIn(rib, 0.2);
        MNUi.Fx.popIn(demo, 0.3);
        for (i = 0; i < 3; i++) for (var q = 0; q < 4; q++) MNUi.Fx.slideIn(rows[i][q], 0.45 + i * 0.1, i % 2 ? 300 : -300, 0);
        MNUi.Fx.slideIn(hale, 0.75, -300, 0);
        MNUi.Fx.popIn(bub, 0.9);
        MNUi.Fx.popIn(dfr, 0.95);
        MNUi.Fx.popIn(bb.node, 0.35); MNUi.Fx.popIn(bn.node, 0.4);
        MNUi.Fx.breathe(bn.node, 0.035, 1.4, 0.8);
        return p;
    }

    /**
     * Hỏi lại trước khi rời game (anh 02/12 "btn back nên có popup confirm"): kit NOT QUITE đã duyệt - tấm kem c_nq_panel (giữ tỉ lệ
     * ảnh, không ép), Hale ló trên, ruy băng đỏ c_nq_rib + chữ, câu hỏi navy đậm, nút đỏ CÓ (rời) | nút xanh KHÔNG (ở lại).
     * Phím back / chạm ngoài = KHÔNG.   MNPopups.confirm(owner, { title, text, yes, no, onYes })
     */
    function confirm(owner, o) {
        var p = new MNUi.Pop(owner, 900, 900, { panel: false, dim: 160 });
        var PW = 860, PH = PW * 714 / 935, top = PH / 2 - 130, cy = -130;       // tấm hạ xuống chừa chỗ Hale ló trên
        // anh 09/12 "popup rời game hơi trống, nên kéo dải băng title và nhân vật thấp hơn": ruy băng + Hale hạ RD đv vào trong tấm
        // (ruy băng che viền trên tấm), câu nằm giữa đáy ruy băng và đỉnh 2 nút
        var RD = 58, RH = 700 * 171 / 621, ribY = cy + PH / 2 - 40 - RD;
        p.art('c_nq_panel', PW, 0, cy, 1, PH);
        p.art('hale_peek', 380, 0, cy + PH / 2 + 380 * 394 / 453 * 0.5 - 70 - RD, 2);
        var rib = new cc.Node();
        rib.setCascadeOpacityEnabled(true);
        var rs = MNArt.sprite('c_nq_rib', 700);
        rib.addChild(rs, 0);
        var tl = MNArt.label(o.title, 64, C.cream, { font: 'black', outline: cc.color(96, 12, 18) });
        MNArt.fit(tl, 470, 76);
        tl.setPosition(0, slotLabelY(tl, tl._fs, tl._font, 'c_nq_rib', MNArt.w(rs), MNArt.h(rs), 0, 0));      // giữa lòng đỏ (anh 03/12)
        rib.addChild(tl, 1);
        tl._title = true; rs._titlePlaque = { name: 'c_nq_rib', w: MNArt.w(rs), h: MNArt.h(rs), cap: 0, sprite: true };
        p.add(rib, 0, ribY, 9);
        var t = MNArt.label(o.text, 46, cc.color(12, 18, 44), { font: 'black', w: 680 });
        MNArt.fit(t, 700, 150);
        // 2 nút cùng cỡ (đỏ c_btn_red 502 x 169 / xanh c_btn_green 502 x 174 - cùng bộ, cao 114 đv, lệch tỉ lệ < 3 %)
        var BY = cy - PH / 2 + 122;
        p.add(t, 0, ((ribY - RH / 2 + 14) + (BY + 57)) / 2, 5);           // giữa đáy dải đỏ (đuôi gập ~14 đv) và đỉnh nút
        var by = p.button('c_btn_red', 340, -182, BY, o.yes, function () { p.closeFx(function () { if (o.onYes) o.onYes(); }); },
            { sound: 'button', size: 56, textW: 250, h: 114 });
        var bn = p.button('c_btn_green', 340, 182, BY, o.no, function () { p.closeFx(); }, { sound: 'button', size: 56, textW: 250, h: 114 });
        MNUi.Fx.breathe(bn.node, 0.03, 1.4, 1.2);
        p.onBack = function () { p.closeFx(); };
        p.onTouch = function (phase, x, y) {
            var out = Math.abs(x) > PW / 2 || y > cy + PH / 2 + 120 || y < cy - PH / 2;
            if (phase === 'ended' && out) { p.closeFx(); return true; }
            return out;
        };
        p.place(cy + PH / 2 + 380 * 394 / 453 - 70 - RD, cy - PH / 2);
        p.open();
        p.yesBtn = by; p.noBtn = bn;
        return p;
    }

    return { _slice3: slice3, pill: pill, bar3: bar3, barFillY: barFillY, pillFaceY: pillFaceY, PILLCAP: PILLCAP, slotMid: slotMid, capDy: capDy, inkDy: inkDy, slotLabelY: slotLabelY, SLOT: SLOT, _nodeBtn: nodeBtn, solved: solved, wrong: wrong, hintBuy: hintBuy, HB_COST: HB_COST, confirm: confirm, hintCard: hintCard, hideHint: hideHint, toast: toast, nudge: nudge, settings: settings, tutorial: tutorial,
             portraitRow: portraitRow };
})();
