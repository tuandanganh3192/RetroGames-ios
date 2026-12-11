// FILE: src/jsGames/ManorMysteries/MNGen.js
/**
 * Manor Mysteries - bộ sinh bàn (tự viết): chia phòng -> đặt đồ -> chọn lời giải (nạn nhân + hung thủ chung phòng
 * đúng 2 người) -> mỗi nghi phạm 1 mảnh lời khai -> thêm mảnh cho người còn "kẹt" tới khi MNSolver.solveLogic giải được
 * không cần đoán (=> đúng 1 nghiệm) -> bỏ bớt mảnh thừa. Cùng seed + mức khó luôn ra cùng một bàn.
 *   MNGen.generate('medium', 12345) -> bàn (object thuần, lưu JSON được) hoặc null.
 */
var MNGen = (function () {
    var DATA = MNData, R = MNRules, S = MNSolver, OBJ = DATA.OBJ;

    function rng(seed) {
        var s = (seed >>> 0) || 0x9e3779b9;
        var f = function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
        f.int = function (k) { return Math.floor(f() * k); };
        f.pick = function (a) { return a[Math.floor(f() * a.length)]; };
        f.shuffle = function (a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(f() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
        for (var i = 0; i < 8; i++) f();
        return f;
    }

    // ---------------- phòng ----------------
    function nbrs(n, c) {
        var r = Math.floor(c / n), cc = c % n, o = [];
        if (r > 0) o.push(c - n); if (r < n - 1) o.push(c + n); if (cc > 0) o.push(c - 1); if (cc < n - 1) o.push(c + 1);
        return o;
    }
    function connected(n, roomOf, id) {
        var cells = [], i;
        for (i = 0; i < roomOf.length; i++) if (roomOf[i] === id) cells.push(i);
        if (!cells.length) return false;
        var seen = {}, st = [cells[0]], cnt = 0; seen[cells[0]] = true;
        while (st.length) {
            var c = st.pop(); cnt++;
            var nb = nbrs(n, c);
            for (i = 0; i < nb.length; i++) if (roomOf[nb[i]] === id && !seen[nb[i]]) { seen[nb[i]] = true; st.push(nb[i]); }
        }
        return cnt === cells.length;
    }
    function makeRooms(n, k, rnd) {
        var rects = [{ r: 0, c: 0, h: n, w: n }], guard = 0;
        while (rects.length < k && guard++ < 200) {
            rects.sort(function (a, b) { return b.h * b.w - a.h * a.w; });
            var idx = rnd() < 0.7 ? 0 : rnd.int(Math.min(3, rects.length)), R0 = rects[idx];
            if (R0.h * R0.w < 6) { if (idx === 0) break; continue; }
            var horiz = R0.h > R0.w ? true : R0.w > R0.h ? false : rnd() < 0.5;
            var len = horiz ? R0.h : R0.w;
            if (len < 2) continue;
            var cut = len >= 4 ? 2 + rnd.int(len - 3) : 1 + rnd.int(len - 1);
            var a, b;
            if (horiz) { a = { r: R0.r, c: R0.c, h: cut, w: R0.w }; b = { r: R0.r + cut, c: R0.c, h: R0.h - cut, w: R0.w }; }
            else { a = { r: R0.r, c: R0.c, h: R0.h, w: cut }; b = { r: R0.r, c: R0.c + cut, h: R0.h, w: R0.w - cut }; }
            if (a.h * a.w < 3 || b.h * b.w < 3) continue;
            rects.splice(idx, 1, a, b);
        }
        var roomOf = [], i, j;
        for (i = 0; i < rects.length; i++) {
            var q = rects[i];
            for (var rr = q.r; rr < q.r + q.h; rr++) for (var cc = q.c; cc < q.c + q.w; cc++) roomOf[rr * n + cc] = i;
        }
        // lắc biên: chuyển ô biên sang phòng bên cạnh cho phòng bớt vuông vức
        var moves = Math.round(n * 1.6);
        for (j = 0; j < moves * 20 && moves > 0; j++) {
            var cell = rnd.int(n * n), nb = nbrs(n, cell), other = [];
            for (i = 0; i < nb.length; i++) if (roomOf[nb[i]] !== roomOf[cell]) other.push(roomOf[nb[i]]);
            if (!other.length) continue;
            var src = roomOf[cell], dst = rnd.pick(other), size = 0;
            for (i = 0; i < roomOf.length; i++) if (roomOf[i] === src) size++;
            if (size <= 3) continue;
            roomOf[cell] = dst;
            if (!connected(n, roomOf, src)) { roomOf[cell] = src; continue; }
            moves--;
        }
        return { roomOf: roomOf, count: rects.length };
    }

    function nameRooms(n, roomOf, count, rnd) {
        var sizes = [], i;
        for (i = 0; i < count; i++) sizes.push({ id: i, size: 0, border: false });
        for (i = 0; i < roomOf.length; i++) {
            sizes[roomOf[i]].size++;
            var r = Math.floor(i / n), c = i % n;
            if (r === 0 || c === 0 || r === n - 1 || c === n - 1) sizes[roomOf[i]].border = true;
        }
        sizes.sort(function (a, b) { return b.size - a.size; });
        var big = rnd.shuffle(['Ballroom', 'Dining Room', 'Hall', 'Library']);
        var pool = rnd.shuffle(['Study', 'Kitchen', 'Parlour', 'Billiard Room', 'Gallery', 'Music Room', 'Bedroom', 'Wine Cellar', 'Greenhouse']);
        var names = [], used = {};
        for (i = 0; i < sizes.length; i++) {
            var nm;
            if (i === 0) nm = big.pop();
            else if (sizes[i].border && !used.Garden && rnd() < 0.25) nm = 'Garden';
            else if (i === 1 && rnd() < 0.5) nm = big.pop();
            else { do { nm = pool.length ? pool.pop() : big.pop(); } while (used[nm]); }
            used[nm] = true;
            names[sizes[i].id] = nm;
        }
        var rooms = [];
        for (i = 0; i < count; i++) rooms.push({ name: names[i] });
        return rooms;
    }

    // ---------------- đồ vật ----------------
    function placeObjects(P, rnd) {
        var n = P.n, N2 = n * n, i, k;
        P.obj = []; P.grp = [];
        for (i = 0; i < N2; i++) { P.obj[i] = ''; P.grp[i] = -1; }
        var gid = 0;
        function nonBlockLeft(line, isRow) {
            var c = 0;
            for (var t = 0; t < n; t++) { var cell = isRow ? line * n + t : t * n + line; if (!P.obj[cell] || OBJ[P.obj[cell]].stand) c++; }
            return c;
        }
        function canBlock(cell) {
            var r = Math.floor(cell / n), c = cell % n;
            return nonBlockLeft(r, true) > 2 && nonBlockLeft(c, false) > 2;
        }
        function isEdge(cell) {
            var nb = nbrs(n, cell);
            if (nb.length < 4) return true;
            for (var t = 0; t < nb.length; t++) if (P.roomOf[nb[t]] !== P.roomOf[cell]) return true;
            return false;
        }
        for (var ro = 0; ro < P.rooms.length; ro++) {
            var cells = [];
            for (i = 0; i < N2; i++) if (P.roomOf[i] === ro) cells.push(i);
            var budget = Math.max(1, Math.round(cells.length * (0.35 + rnd() * 0.15)));
            var free = function () { var o = []; for (var t = 0; t < cells.length; t++) if (!P.obj[cells[t]]) o.push(cells[t]); return o; };
            var blockedIn = 0;
            var list = DATA.ROOMS[P.rooms[ro].name] || DATA.ROOMS.Study;
            var used = 0;
            for (k = 0; k < list.length * 2 && used < budget; k++) {
                var it = list[k % list.length], t = it.t, fr = free();
                if (k >= list.length && it.sig2) continue;     // đồ đặc trưng 2 ô chỉ một bộ / phòng (không có mảnh 1 ô)
                if (fr.length <= 1) break;
                var stand = OBJ[t].stand;
                if (!stand && cells.length - blockedIn <= 3) continue;
                var cand = [];
                for (i = 0; i < fr.length; i++) {
                    if (it.edge && !isEdge(fr[i])) continue;
                    if (!stand && !canBlock(fr[i])) continue;
                    cand.push(fr[i]);
                }
                if (t === 'chair') {
                    // ghế ưu tiên cạnh bàn
                    var near = [];
                    for (i = 0; i < cand.length; i++) {
                        var nb2 = nbrs(n, cand[i]);
                        for (var z = 0; z < nb2.length; z++) if (P.obj[nb2[z]] === 'table') { near.push(cand[i]); break; }
                    }
                    if (near.length) cand = near;
                }
                if (!cand.length) continue;
                var cell0 = rnd.pick(cand);
                if (t === 'bed') {
                    var nb3 = rnd.shuffle(nbrs(n, cell0)), mate = -1;
                    for (i = 0; i < nb3.length; i++) if (P.roomOf[nb3[i]] === ro && !P.obj[nb3[i]]) { mate = nb3[i]; break; }
                    if (mate < 0) continue;
                    P.obj[cell0] = P.obj[mate] = 'bed'; P.grp[cell0] = P.grp[mate] = gid++; used += 2;
                    continue;
                }
                P.obj[cell0] = t; used++;
                if (!stand) blockedIn++;
                var blob = it.blob || 1;
                if (blob > 1) {
                    var g = gid++, grown = [cell0]; P.grp[cell0] = g;
                    for (var b = 1; b < blob; b++) {
                        var opts = [];
                        for (i = 0; i < grown.length; i++) {
                            var nb4 = nbrs(n, grown[i]);
                            for (var y = 0; y < nb4.length; y++) {
                                var q = nb4[y];
                                if (P.roomOf[q] !== ro || P.obj[q]) continue;
                                if (!stand && (!canBlock(q) || cells.length - blockedIn <= 3)) continue;
                                opts.push(q);
                            }
                        }
                        if (!opts.length) break;
                        var nx = rnd.pick(opts);
                        P.obj[nx] = t; P.grp[nx] = g; grown.push(nx); used++;
                        if (!stand) blockedIn++;
                    }
                }
            }
        }
    }

    /** Phòng nào cũng có đồ đặc trưng (DATA.SIG) nhìn thấy; đồ 2 ô thì đủ 2 ô. */
    function hasSigs(P) {
        for (var ro = 0; ro < P.rooms.length; ro++) {
            var sg = DATA.SIG[P.rooms[ro].name], ok = false;
            if (!sg) continue;
            for (var i = 0; i < P.obj.length && !ok; i++) {
                if (P.roomOf[i] !== ro || P.obj[i] !== sg.t) continue;
                if (!sg.two) { ok = true; break; }
                for (var j = 0; j < P.obj.length; j++) if (j !== i && P.grp[i] >= 0 && P.grp[j] === P.grp[i]) { ok = true; break; }
            }
            if (!ok) return false;
        }
        return true;
    }

    // ---------------- lời giải ----------------
    function findSolution(P, rnd, m) {
        var n = P.n, tries;
        for (tries = 0; tries < 250; tries++) {
            var cols = [], usedC = {}, ok = true;
            for (var r = 0; r < n && ok; r++) {
                var opts = [];
                for (var c = 0; c < n; c++) if (!usedC[c] && !P.blocked[r * n + c]) opts.push(c);
                if (!opts.length) { ok = false; break; }
                var pick = rnd.pick(opts); usedC[pick] = true; cols.push(pick);
            }
            if (!ok) continue;
            var cells = []; for (r = 0; r < n; r++) cells.push(r * n + cols[r]);
            // n người trên n hàng; nếu m < n thì bỏ bớt (không xảy ra với bàn vuông)
            var byRoom = {};
            for (var i = 0; i < cells.length; i++) { var ro = P.roomOf[cells[i]]; (byRoom[ro] = byRoom[ro] || []).push(cells[i]); }
            var pairs = [];
            for (var k in byRoom) if (byRoom[k].length === 2) pairs.push(byRoom[k]);
            if (!pairs.length) continue;
            return { cells: cells, pair: rnd.pick(pairs) };
        }
        return null;
    }

    // ---------------- lời khai ----------------
    function candidates(P, i, pos) {
        var c = pos[i], out = [], n = P.n, k, j, o;
        var ro = P.roomOf[c], cnt = 0;
        for (j = 0; j < pos.length; j++) if (P.roomOf[pos[j]] === ro) cnt++;
        out.push({ t: 'room', r: ro, w: 'room' });
        for (o in P.beside[c]) out.push({ t: 'beside', o: o, w: 'beside' });
        if (P.obj[c] && OBJ[P.obj[c]].stand) out.push({ t: 'on', o: P.obj[c], w: 'on' });
        var present = {};
        for (k = 0; k < P.obj.length; k++) if (P.obj[k]) present[P.obj[k]] = true;
        for (o in present) {
            if (OBJ[o].beside && !P.beside[c][o]) out.push({ t: 'notBeside', o: o, w: 'notBeside' });
            if (OBJ[o].stand && P.obj[c] !== o) out.push({ t: 'notOn', o: o, w: 'notOn' });
        }
        for (k = 0; k < P.rooms.length; k++) if (k !== ro) out.push({ t: 'notRoom', r: k, w: 'notRoom' });
        if (cnt === 1) out.push({ t: 'alone', w: 'alone' });
        if (P.roomCorner[c]) out.push({ t: 'corner', w: 'corner' });
        var rc0 = R.rc(P, c);
        if (rc0[0] === 0) out.push({ t: 'border', s: 'top', w: 'border' });
        if (rc0[0] === n - 1) out.push({ t: 'border', s: 'bottom', w: 'border' });
        if (rc0[1] === 0) out.push({ t: 'border', s: 'left', w: 'border' });
        if (rc0[1] === n - 1) out.push({ t: 'border', s: 'right', w: 'border' });
        for (j = 0; j < pos.length; j++) {
            if (j === i || j === P.victim) continue;
            if (P.roomOf[pos[j]] === ro) out.push({ t: 'with', p: j, w: 'with' });
            else out.push({ t: 'notWith', p: j, w: 'notWith' });
            var rcj = R.rc(P, pos[j]);
            out.push({ t: 'compass', p: j, d: rc0[0] < rcj[0] ? 'N' : 'S', w: 'compass' });
            out.push({ t: 'compass', p: j, d: rc0[1] < rcj[1] ? 'W' : 'E', w: 'compass' });
        }
        return out;
    }
    function sameAtom(a, b) { return a.t === b.t && a.r === b.r && a.o === b.o && a.p === b.p && a.d === b.d && a.s === b.s; }
    function clash(atoms, a) {
        for (var k = 0; k < atoms.length; k++) {
            var b = atoms[k];
            if (sameAtom(a, b)) return true;
            if ((a.t === 'room' || a.t === 'notRoom') && (b.t === 'room' || b.t === 'notRoom')) return true;
            if ((a.t === 'with' || a.t === 'alone') && (b.t === 'with' || b.t === 'alone')) return true;
            if (a.t === b.t && a.t !== 'beside' && a.t !== 'notBeside') return true;
        }
        return false;
    }
    function weighted(list, W, rnd) {
        var tot = 0, i;
        for (i = 0; i < list.length; i++) tot += (W[list[i].w] || 0);
        if (tot <= 0) return null;
        var x = rnd() * tot;
        for (i = 0; i < list.length; i++) { x -= (W[list[i].w] || 0); if (x <= 0) return list[i]; }
        return list[list.length - 1];
    }
    function strip(a) { var o = {}; for (var k in a) if (k !== 'w' && a.hasOwnProperty(k)) o[k] = a[k]; return o; }

    /** Mảnh lời khai mới cho người đang kẹt: ưu tiên mảnh gạch được nhiều ô (mức dễ chọn mạnh nhất). */
    function addAtom(P, i, pos, Dcur, L, rnd) {
        var cand = candidates(P, i, pos), atoms = P.chars[i].atoms, scored = [];
        for (var k = 0; k < cand.length; k++) {
            var a = cand[k];
            if (clash(atoms, a) || !(L.w[a.w] > 0)) continue;
            var cut;
            if (R.isPair(a) || a.t === 'alone') cut = Dcur.length * 0.4;
            else { cut = 0; for (var t = 0; t < Dcur.length; t++) if (!R.evalUnary(P, a, Dcur[t])) cut++; }
            if (cut <= 0) continue;
            scored.push({ a: a, s: cut * (0.6 + L.w[a.w] / 4) + rnd() });
        }
        if (!scored.length) return false;
        scored.sort(function (x, y) { return y.s - x.s; });
        var top = L.key === 'veryeasy' || L.key === 'easy' ? 1 : L.key === 'medium' ? 2 : 3;
        atoms.push(strip(rnd.pick(scored.slice(0, top)).a));
        return true;
    }

    function build(L, seed) {
        var rnd = rng(seed), n = L.n;
        var k = L.rooms[0] + rnd.int(L.rooms[1] - L.rooms[0] + 1);
        var lay = makeRooms(n, k, rnd);
        var P = { n: n, level: L.key, seed: seed, roomOf: lay.roomOf };
        P.rooms = nameRooms(n, lay.roomOf, lay.count, rnd);
        placeObjects(P, rnd);
        if (!hasSigs(P)) { if (MNGen.why) MNGen.why.sig = (MNGen.why.sig || 0) + 1; return null; }
        R.prepare(P);
        var sol = findSolution(P, rnd, n);
        if (!sol) { if (MNGen.why) MNGen.why.nosol = (MNGen.why.nosol || 0) + 1; return null; }
        // nhân vật: A.. (n-1 chữ) + V
        var letters = 'ABCDEFGH'.slice(0, n - 1).split('');
        P.chars = [];
        for (var i = 0; i < letters.length; i++) {
            var v = DATA.CAST[letters[i]][rnd.int(2)];
            P.chars.push({ L: letters[i], name: v.name, role: v.role, g: v.g, atoms: [] });
        }
        var vv = DATA.CAST.V[rnd.int(2)];
        P.chars.push({ L: 'V', name: vv.name, role: vv.role, g: vv.g, atoms: [{ t: 'victim' }] });
        P.victim = n - 1;
        // gán ô: nạn nhân + hung thủ vào cặp chung phòng, còn lại xáo
        var murderer = rnd.int(n - 1), rest = [], pos = [];
        var pairCells = rnd.shuffle(sol.pair.slice());
        for (i = 0; i < sol.cells.length; i++) if (sol.cells[i] !== sol.pair[0] && sol.cells[i] !== sol.pair[1]) rest.push(sol.cells[i]);
        rnd.shuffle(rest);
        pos[P.victim] = pairCells[0]; pos[murderer] = pairCells[1];
        for (i = 0; i < n - 1; i++) if (i !== murderer) pos[i] = rest.pop();
        P.sol = pos; P.murderer = murderer;
        // mảnh đầu cho mỗi nghi phạm
        for (i = 0; i < n - 1; i++) {
            var c0 = weighted(candidates(P, i, pos), L.w, rnd);
            if (c0) P.chars[i].atoms.push(strip(c0));
        }
        // thêm mảnh tới khi giải được không đoán
        // thêm mảnh tới khi giải được ở mức <= 2 (rẻ); bước bỏ mảnh thừa phía dưới mới dùng đủ L.rules (giả định 1 bước) để
        // bàn khó cần suy luận sâu
        var addLv = Math.min(L.rules, 2);
        for (var it = 0; it < n * 4; it++) {
            var res = S.solveLogic(P, addLv);
            if (res.ok) break;
            var stuck = [];
            for (i = 0; i < n - 1; i++) if (res.D[i].length > 1 && P.chars[i].atoms.length < L.maxAtoms) stuck.push(i);
            if (!stuck.length) { if (MNGen.why) MNGen.why.full = (MNGen.why.full || 0) + 1; return null; }
            stuck.sort(function (a, b) { return res.D[b].length - res.D[a].length; });
            var who = rnd() < 0.7 ? stuck[0] : rnd.pick(stuck);
            if (!addAtom(P, who, pos, res.D[who], L, rnd)) {
                var added = false;
                for (var s = 0; s < stuck.length && !added; s++) added = addAtom(P, stuck[s], pos, res.D[stuck[s]], L, rnd);
                if (!added) { if (MNGen.why) MNGen.why.noatom = (MNGen.why.noatom || 0) + 1; return null; }
            }
        }
        if (!S.solveLogic(P, addLv).ok) return null;
        // bỏ mảnh thừa (người có 2 mảnh)
        var order = []; for (i = 0; i < n - 1; i++) if (P.chars[i].atoms.length > 1) order.push(i);
        rnd.shuffle(order);
        for (i = 0; i < order.length; i++) {
            var ch = P.chars[order[i]];
            for (var q = ch.atoms.length - 1; q >= 0 && ch.atoms.length > 1; q--) {
                var saved = ch.atoms.splice(q, 1)[0];
                if (!S.solveLogic(P, L.rules).ok) ch.atoms.splice(q, 0, saved);
            }
        }
        var fin = S.solveLogic(P, L.rules);
        if (!fin.ok) return null;
        for (i = 0; i < pos.length; i++) if (fin.pos[i] !== pos[i]) return null;
        // mức luật thực sự cần (1 / 2 / 3)
        P.needLevel = S.solveLogic(P, 1).ok ? 1 : S.solveLogic(P, 2).ok ? 2 : 3;
        P.grade = S.grade(P);
        if (!P.grade.ok) return null;
        P.title = DATA.TITLES[(seed >>> 0) % DATA.TITLES.length];
        return P;
    }

    /** Đủ độ sâu suy luận của mức chưa: số lượt bậc 3 (cặp / tam giác) >= min3, bậc 4 (giả định 1 bước) >= min4. */
    function deepEnough(P, L) {
        var g = P.grade.steps;
        return g[3] + g[4] >= (L.min3 || 0) + (L.min4 || 0) && g[3] >= Math.min(L.min3 || 0, 1) && g[4] >= (L.min4 || 0);
    }

    /** Sinh 1 bàn ở mức khó levelKey từ seed. Mức có min3 / min4 chỉ nhận bàn đủ sâu (thử tối đa 400 kịch bản). */
    function generate(levelKey, seed, tries, accept) {
        var L = DATA.LEVELS[levelKey], deep = (L.min3 || 0) + (L.min4 || 0) > 0;
        tries = tries || (deep ? 400 : 150);
        for (var t = 0; t < tries; t++) {
            var P = build(L, (seed * 7919 + t * 104729) >>> 0);
            if (!P) continue;
            P.seed = seed; P.tries = t + 1;
            if ((!deep || deepEnough(P, L)) && (!accept || accept(P))) return P;   // accept: lọc thêm (độ dài lời khai, build-pack)
        }
        return null;
    }

    /** Bàn -> object JSON gọn (bỏ bảng phụ tính lại được bằng MNRules.prepare). */
    function toJSON(P) {
        return { n: P.n, level: P.level, seed: P.seed, title: P.title, roomOf: P.roomOf, rooms: P.rooms, obj: P.obj, grp: P.grp,
                 chars: P.chars, victim: P.victim, murderer: P.murderer, sol: P.sol, needLevel: P.needLevel, tier: P.grade ? P.grade.steps.slice(1) : null };
    }

    return { generate: generate, toJSON: toJSON, rng: rng, hasSigs: hasSigs, deepEnough: deepEnough };
})();
