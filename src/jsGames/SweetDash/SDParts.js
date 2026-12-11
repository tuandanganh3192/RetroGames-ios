// FILE: src/jsGames/SweetDash/SDParts.js
/**
 * GÓI TẢI RIÊNG từng hero / thú của Gummy Rush (mã nội bộ SweetDash; anh duyệt sơ đồ 02/12, bộ tải CDN mới CdnUpdater.fetchPart —
 * docs/superpowers/specs/2026-08-24-boot-cpp-cdn-toan-phan-design.md mục "Phần con").
 *   - cdn-parts.json mục SweetDash / SweetDash_dev "lazy": mỗi hero không mặc định một nhóm hero_<id> (trang sảnh skins/sd_h_<id> +
 *     trang trong ván art/sd_hx_<id>), mỗi thú không mặc định pet_<id> (skins/sd_p_<id>). Game chính giữ Gummy + ong, ảnh thẻ MỌI
 *     hero / thú (trang cards), toàn bộ mã + số liệu. Chạm ô game không tải nhóm chưa từng tải; nhóm đã tải thì cập nhật cùng game.
 *   - SDParts.use(hid, pid, lobby): như SDSkins.use nhưng bộ chưa có trên máy -> hiện / chạy bằng bộ mặc định (Gummy / ong), không
 *     bao giờ chặn. Trả { H, PT, h, p, vh, vp } (bộ khung hero, bộ khung thú, id hero / thú thật sự dùng, id bộ hình). Hero / thú
 *     CHƯA CÓ art (dàn 15 hero 03/12, chưa gộp trang skin): hình tạm Gummy / ong (SDParts.vis), kỹ năng vẫn theo id thật.
 *   - SDParts.fetch(kind 'hero' | 'pet', id, fn): tải nền nhóm của bộ; fn(st) mỗi nhịp tiến độ + lúc xong (st = { g, kind, id,
 *     busy, d, t (byte), err, ok }). Mất mạng: err 'offline'; lỗi khác 'failed'. Xong -> SDParts.ver() tăng: sảnh / bục tự đổi.
 *     fn có thể tới sau khi màn đã rời: màn gỡ bằng SDParts.off(fn) lúc rời, vẫn kiểm node còn sống.
 *   - SDParts.prefetch(P): vào sảnh tải nền mọi bộ ĐÃ SỞ HỮU còn thiếu (đang dùng trước), lần lượt; mất mạng thì thôi (lần sau thử lại).
 *   Portal cũ (không có CdnUpdater.fetchPart): bộ tải cũ tải CẢ gói lúc chạm ô -> file luôn có, không gọi gì.
 */
var SDParts = (function () {
    var DEF = { hero: 'gummy', pet: 'bee' }, DL = {}, VER = 0, PF = { on: 0 };
    // harness (tools/sd/scene-test.js): miss = { nhóm: 1 } giả bộ chưa tải; api = CdnUpdater giả
    var TEST = { miss: null, api: null };
    var G = SDSkins.G, PAGES = SDKit.PAGES;

    function known(kind, id) { return kind === 'pet' ? !!G.pet[id] : !!G.hero[id]; }
    function group(kind, id) { return (kind === 'pet' ? 'pet_' : 'hero_') + id; }

    /** File của nhóm (đúng danh sách khai `lazy` trong cdn-parts.json). */
    function files(kind, id) {
        var o = [], pg;
        if (!known(kind, id)) return o;
        pg = PAGES[kind === 'pet' ? G.pet[id].pg : G.hero[id].pg];
        if (pg) o.push(pg.plist, pg.img);
        if (kind === 'hero' && PAGES['hx_' + id]) o.push(PAGES['hx_' + id].plist, PAGES['hx_' + id].img);
        return o;
    }

    /** Bộ đã nằm trên máy (mặc định / '' / id lạ: luôn có). */
    function has(kind, id) {
        if (!id || id === DEF[kind] || !known(kind, id)) return true;
        if (TEST.miss) return !TEST.miss[group(kind, id)];
        if (typeof jsb === 'undefined' || !jsb.fileUtils) return true;
        var f = files(kind, id);
        for (var i = 0; i < f.length; i++) if (!jsb.fileUtils.isFileExist(f[i])) return false;
        return true;
    }

    /** Bộ thật sự dùng: chưa tải thì mặc định (hero Gummy, thú ong; '' = không thú giữ nguyên). */
    function eff(hid, pid) {
        return { h: has('hero', hid) ? hid : DEF.hero, p: pid ? (has('pet', pid) ? pid : DEF.pet) : '' };
    }

    /** Id bộ HÌNH: hero / thú chưa có art (dàn mới 03/12 chưa gộp trang skin) -> hình tạm Gummy / ong; kỹ năng vẫn theo id thật. */
    function vis(kind, id) { return id && !known(kind, id) ? DEF[kind] : id; }

    function use(hid, pid, lobby) {
        var e = eff(hid, pid), vh = vis('hero', e.h), vp = vis('pet', e.p);
        return { H: SDSkins.use(vh, vp, lobby), PT: SDSkins.pet(vp), h: e.h, p: e.p, vh: vh, vp: vp };
    }

    function api() {
        if (TEST.api) return TEST.api;
        return typeof CdnUpdater !== 'undefined' && CdnUpdater && typeof CdnUpdater.fetchPart === 'function' ? CdnUpdater : null;
    }

    function emit(st) {
        var ls = st.ls.slice();
        for (var i = 0; i < ls.length; i++) {
            try { ls[i](st); } catch (e) { cc.log('SDParts: ben nghe nem loi ' + e); }
        }
    }

    function fetch(kind, id, fn) {
        var g = group(kind, id), st = DL[g];
        if (!st) st = DL[g] = { g: g, kind: kind, id: id, ls: [], busy: 0, d: 0, t: 0, err: null, ok: 0 };
        if (fn && st.ls.indexOf(fn) < 0) st.ls.push(fn);
        if (st.busy) return st;
        if (has(kind, id)) { st.ok = 1; st.err = null; emit(st); return st; }
        var A = api();
        st.ok = 0; st.err = null; st.d = 0; st.t = 0;
        if (!A) { st.err = 'failed'; emit(st); return st; }
        st.busy = 1;
        emit(st);
        A.fetchPart('SweetDash', { sub: g }, function (d, t) {
            st.d = d; st.t = t;
            emit(st);
        }, function (err) {
            st.busy = 0;
            st.ok = has(kind, id) ? 1 : 0;
            st.err = st.ok ? null : (err === 'offline' ? 'offline' : 'failed');
            if (st.ok) VER++;
            cc.log('SDParts: ' + g + (st.ok ? ' xong' : ' loi ' + err));
            emit(st);
        });
        return st;
    }

    /** Phần trăm đã tải (0..100) của trạng thái st. */
    function pct(st) { return st && st.t > 0 ? Math.max(0, Math.min(100, Math.floor(st.d * 100 / st.t))) : 0; }

    function state(kind, id) { return DL[group(kind, id)] || null; }

    function off(fn) {
        for (var g in DL) if (DL.hasOwnProperty(g)) {
            var i = DL[g].ls.indexOf(fn);
            if (i >= 0) DL[g].ls.splice(i, 1);
        }
    }

    function prefetch(P) {
        if (PF.on || !api() || !P) return;
        var q = [], seen = {}, k;
        var add = function (kind, id) {
            var g = group(kind, id);
            if (id && !seen[g] && !has(kind, id)) { seen[g] = 1; q.push([kind, id]); }
        };
        add('hero', P.hero); add('pet', P.pet);
        for (k in P.hl) if (P.hl.hasOwnProperty(k)) add('hero', k);
        for (k in P.pl) if (P.pl.hasOwnProperty(k)) add('pet', k);
        if (!q.length) return;
        PF.on = 1;
        var next = function () {
            var it = q.shift();
            if (!it) { PF.on = 0; return; }
            var cb = function (st) {
                if (st.busy) return;
                var i = st.ls.indexOf(cb);
                if (i >= 0) st.ls.splice(i, 1);
                if (st.err === 'offline') { PF.on = 0; return; }
                next();
            };
            fetch(it[0], it[1], cb);
        };
        next();
    }

    function ver() { return VER; }

    /** Harness: xoá trạng thái tải (mỗi kịch bản bắt đầu sạch). */
    function reset() { DL = {}; PF.on = 0; }

    return { DEF: DEF, TEST: TEST, group: group, files: files, has: has, eff: eff, vis: vis, use: use, fetch: fetch, pct: pct, state: state,
             off: off, prefetch: prefetch, ver: ver, reset: reset };
})();
