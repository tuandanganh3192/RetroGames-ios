// FILE: src/jsGames/ManorMysteries/MNRules.js
/**
 * Manor Mysteries - luật thuần của một bàn (không vẽ, không cocos):
 *   - Bàn n×n chia phòng (vùng có tường bao). Ô có đồ cản thì không ai đứng.
 *   - n nhân vật (n-1 nghi phạm + nạn nhân V): mỗi hàng, mỗi cột đúng 1 người.
 *   - Nạn nhân ở trong phòng có ĐÚNG 2 người: nạn nhân + hung thủ.
 *   - Mỗi nghi phạm có 1-2 "mảnh" lời khai (atom); mọi lời khai đều đúng.
 * Atom: room / notRoom {r}, beside / notBeside {o}, on / notOn {o}, alone, with / notWith {p},
 *       compass {p, d: N|S|W|E}, corner, border {s: top|bottom|left|right}, victim.
 */
var MNRules = (function () {
    var O = MNData.OBJ;

    function rc(P, cell) { return [Math.floor(cell / P.n), cell % P.n]; }

    /** Tính bảng phụ của bàn: blocked, beside (loại đồ kề cùng phòng), góc phòng. Gọi 1 lần sau khi dựng bàn. */
    function prepare(P) {
        var n = P.n, N2 = n * n, i, d;
        P.blocked = []; P.beside = []; P.roomCorner = [];
        for (i = 0; i < N2; i++) P.blocked[i] = !!(P.obj[i] && !O[P.obj[i]].stand);
        var DR = [-1, 1, 0, 0], DC = [0, 0, -1, 1];
        for (i = 0; i < N2; i++) {
            var r = Math.floor(i / n), c = i % n, set = {}, walls = [false, false, false, false];
            for (d = 0; d < 4; d++) {
                var rr = r + DR[d], cc = c + DC[d];
                if (rr < 0 || rr >= n || cc < 0 || cc >= n) { walls[d] = true; continue; }
                var j = rr * n + cc;
                if (P.roomOf[j] !== P.roomOf[i]) { walls[d] = true; continue; }
                var t = P.obj[j];
                if (!t || !O[t].beside) continue;
                if (P.grp[j] >= 0 && P.grp[j] === P.grp[i]) continue;
                set[t] = true;
            }
            P.beside[i] = set;
            P.roomCorner[i] = (walls[0] || walls[1]) && (walls[2] || walls[3]);
        }
        // Số "món" mỗi loại (giường 2 ô tính 1) - để viết "the" / "a".
        P.objCount = {};
        var seen = {};
        for (i = 0; i < N2; i++) {
            var tt = P.obj[i]; if (!tt) continue;
            var key = P.grp[i] >= 0 ? 'g' + P.grp[i] : 'c' + i;
            if (seen[key]) continue; seen[key] = true;
            P.objCount[tt] = (P.objCount[tt] || 0) + 1;
        }
        return P;
    }

    /** Atom chỉ phụ thuộc ô của chính người đó. Trả true/false; atom không phải đơn ngôi trả null. */
    function evalUnary(P, a, cell) {
        var p = rc(P, cell);
        switch (a.t) {
            case 'room': return P.roomOf[cell] === a.r;
            case 'notRoom': return P.roomOf[cell] !== a.r;
            case 'beside': return !!P.beside[cell][a.o];
            case 'notBeside': return !P.beside[cell][a.o];
            case 'on': return P.obj[cell] === a.o;
            case 'notOn': return P.obj[cell] !== a.o;
            case 'corner': return P.roomCorner[cell];
            case 'border':
                return a.s === 'top' ? p[0] === 0 : a.s === 'bottom' ? p[0] === P.n - 1 : a.s === 'left' ? p[1] === 0 : p[1] === P.n - 1;
        }
        return null;
    }

    /** Atom hai ngôi (mình ở ô a, người kia ở ô b). */
    function evalPair(P, at, a, b) {
        var pa = rc(P, a), pb = rc(P, b);
        switch (at.t) {
            case 'with': return P.roomOf[a] === P.roomOf[b];
            case 'notWith': return P.roomOf[a] !== P.roomOf[b];
            case 'compass':
                return at.d === 'N' ? pa[0] < pb[0] : at.d === 'S' ? pa[0] > pb[0] : at.d === 'W' ? pa[1] < pb[1] : pa[1] > pb[1];
        }
        return null;
    }
    function isPair(a) { return a.t === 'with' || a.t === 'notWith' || a.t === 'compass'; }

    /** Kiểm một cách xếp đầy đủ pos[i] = ô của nhân vật i: đúng mọi luật + mọi lời khai. */
    function verify(P, pos) {
        var n = P.n, i, j, k, rows = {}, cols = {}, occ = {};
        for (i = 0; i < P.chars.length; i++) {
            var c = pos[i];
            if (c === undefined || c < 0 || P.blocked[c]) return false;
            var r = Math.floor(c / n), cc = c % n;
            if (rows[r] || cols[cc] || occ[c]) return false;
            rows[r] = cols[cc] = occ[c] = true;
        }
        var inRoom = {};
        for (i = 0; i < P.chars.length; i++) { var ro = P.roomOf[pos[i]]; inRoom[ro] = (inRoom[ro] || 0) + 1; }
        for (i = 0; i < P.chars.length; i++) {
            var ch = P.chars[i];
            for (k = 0; k < ch.atoms.length; k++) {
                var a = ch.atoms[k];
                if (a.t === 'victim') { if (inRoom[P.roomOf[pos[i]]] !== 2) return false; continue; }
                if (a.t === 'alone') { if (inRoom[P.roomOf[pos[i]]] !== 1) return false; continue; }
                if (isPair(a)) { if (!evalPair(P, a, pos[i], pos[a.p])) return false; continue; }
                if (!evalUnary(P, a, pos[i])) return false;
            }
        }
        return true;
    }

    /**
     * Trạng thái lời khai của người i theo cách xếp DỞ DANG (cảm giác chơi 3 + 4, anh 01/12): 'open' = chưa đặt / còn phụ thuộc
     * người chưa đặt, 'ok' = mọi vế đã thoả chắc chắn, 'bad' = có vế đã sai chắc chắn (kể cả trùng hàng / cột với người khác).
     */
    function clueState(P, pos, i) {
        var c = pos[i], n = P.n, N = P.chars.length, j, k, open = false;
        if (c === undefined || c < 0) return 'open';
        for (j = 0; j < N; j++) if (j !== i && pos[j] >= 0 && (Math.floor(pos[j] / n) === Math.floor(c / n) || pos[j] % n === c % n)) return 'bad';
        var all = true, inRoom = 0;
        for (j = 0; j < N; j++) { if (pos[j] < 0) all = false; else if (P.roomOf[pos[j]] === P.roomOf[c]) inRoom++; }
        var at = P.chars[i].atoms;
        for (k = 0; k < at.length; k++) {
            var a = at[k];
            if (a.t === 'victim') { if (inRoom > 2 || (all && inRoom !== 2)) return 'bad'; if (!all) open = true; continue; }
            if (a.t === 'alone') { if (inRoom > 1) return 'bad'; if (!all) open = true; continue; }
            if (isPair(a)) {
                if (pos[a.p] === undefined || pos[a.p] < 0) { open = true; continue; }
                if (!evalPair(P, a, c, pos[a.p])) return 'bad';
                continue;
            }
            var u = evalUnary(P, a, c);
            if (u === false) return 'bad';
        }
        return open ? 'open' : 'ok';
    }

    /** Hung thủ của một cách xếp đúng: người còn lại trong phòng nạn nhân. */
    function murdererOf(P, pos) {
        var v = P.victim, rv = P.roomOf[pos[v]];
        for (var i = 0; i < P.chars.length; i++) if (i !== v && P.roomOf[pos[i]] === rv) return i;
        return -1;
    }

    // ---------------- chữ lời khai (câu của mình; EN / VI theo MNText.lang(); từ khoá in đậm bọc *...*) ----------------
    // VI: câu mẫu tiếng Việt viết riêng (không dịch từng chữ); danh từ kèm loại từ, "một" khi phòng có nhiều món cùng loại.
    var NOUN_VI = { chair: 'chiếc ghế', rug: 'tấm thảm', bed: 'chiếc giường', table: 'chiếc bàn', bookshelf: 'giá sách',
                    piano: 'cây đàn piano', plant: 'chậu cây', statue: 'bức tượng', clock: 'đồng hồ quả lắc', barrel: 'thùng rượu',
                    cabinet: 'chiếc tủ', fireplace: 'lò sưởi',
                    billiard: 'bàn bi-a', cuerack: 'giá cơ bi-a', stove: 'bếp lò', painting: 'bức tranh' };
    var BARE_VI = { chair: 'ghế', rug: 'thảm', bed: 'giường', table: 'bàn', bookshelf: 'giá sách', piano: 'đàn piano', plant: 'chậu cây',
                    statue: 'tượng', clock: 'đồng hồ quả lắc', barrel: 'thùng rượu', cabinet: 'tủ', fireplace: 'lò sưởi',
                    billiard: 'bàn bi-a', cuerack: 'giá cơ bi-a', stove: 'bếp lò', painting: 'tranh' };
    // đại từ VI theo vai: người lớn tuổi Ông / Bà, người trẻ Anh / Cô
    // anh 14/12 "đồng nhất xưng hô": bảng này là NGUỒN DUY NHẤT - thẻ, hướng dẫn, truyện đều theo (scene-test check soát mọi câu VI / EN).
    // Theo tranh: Dorothy (y tá) trẻ -> Cô; Agatha, Edna (bếp), người tóc bạc / hói -> Bà / Ông
    var YOUNG_VI = { 'Basil': 1, 'Beatrice': 1, 'Clara': 1, 'Dorothy': 1, 'Edmund': 1, 'Felix': 1, 'Florence': 1, 'Greta': 1, 'Gilbert': 1, 'Harriet': 1 };
    // công cụ node (build-pack, gen-test) không nạp MNText -> tiếng Anh
    // (MNRules nạp TRƯỚC MNText -> tra lúc gọi, không lúc nạp)
    var EN_TX = { lang: function () { return 'en'; }, room: function (r) { return r; }, who: function (n) { return n; } };
    function TX() { return typeof MNText !== 'undefined' ? MNText : EN_TX; }
    function pron(ch) {
        if (TX().lang() !== 'vi') return ch.g ? 'She' : 'He';
        return YOUNG_VI[ch.name] ? (ch.g ? 'Cô ấy' : 'Anh ấy') : (ch.g ? 'Bà ấy' : 'Ông ấy');
    }
    function art(P, o) { return (P.objCount[o] === 1 ? 'the *' : 'a *') + O[o].noun + '*'; }
    function phraseEN(P, ch, a) {
        var name = function (i) { return P.chars[i].name; };
        switch (a.t) {
            case 'victim': return 'The victim. ' + pron(ch) + ' was alone with the *culprit*.';
            case 'room': return 'was in the *' + P.rooms[a.r].name + '*';
            case 'notRoom': return 'was *not* in the *' + P.rooms[a.r].name + '*';
            case 'beside': return 'was beside ' + art(P, a.o);
            case 'notBeside': return 'was *not* beside any *' + O[a.o].noun + '*';
            case 'on': return a.o === 'chair' ? 'was sitting in a *chair*' : a.o === 'bed' ? 'was lying on a *bed*' : 'was standing on a *rug*';
            case 'notOn': return a.o === 'chair' ? 'was *not* sitting in a *chair*' : a.o === 'bed' ? 'was *not* on a *bed*' : 'was *not* on a *rug*';
            case 'alone': return 'was *alone*';
            case 'with': return 'was in the same room as *' + name(a.p) + '*';
            case 'notWith': return 'was *not* in the same room as *' + name(a.p) + '*';
            case 'compass': return 'was somewhere *' + ({ N: 'north', S: 'south', W: 'west', E: 'east' })[a.d] + '* of ' + name(a.p);
            case 'corner': return 'was in a *corner* of a room';
            case 'border': return 'was in the *' + ({ top: 'top row', bottom: 'bottom row', left: 'leftmost column', right: 'rightmost column' })[a.s] + '*';
        }
        return '?';
    }
    function phraseVI(P, ch, a) {
        var name = function (i) { return TX().who(P.chars[i].name); }, one = function (o) {
            return (P.objCount[o] === 1 ? '' : 'một ') + '*' + NOUN_VI[o] + '*';
        };
        switch (a.t) {
            case 'victim': return 'Nạn nhân. ' + pron(ch) + ' ở một mình với *thủ phạm*.';
            case 'room': return 'ở trong *' + TX().room(P.rooms[a.r].name) + '*';
            case 'notRoom': return '*không* ở trong *' + TX().room(P.rooms[a.r].name) + '*';
            case 'beside': return 'ở cạnh ' + one(a.o);      // anh 14/12: ô cạnh bàn có thể là ghế (đang ngồi) -> không nói "đứng"
            case 'notBeside': return '*không* ở cạnh *' + BARE_VI[a.o] + '* nào';
            case 'on': return a.o === 'chair' ? 'đang ngồi trên *ghế*' : a.o === 'bed' ? 'đang nằm trên *giường*' : 'đang đứng trên *thảm*';
            case 'notOn': return a.o === 'chair' ? '*không* ngồi trên *ghế*' : a.o === 'bed' ? '*không* nằm trên *giường*' : '*không* đứng trên *thảm*';
            case 'alone': return 'ở *một mình*';
            case 'with': return 'ở cùng phòng với *' + name(a.p) + '*';
            case 'notWith': return '*không* ở cùng phòng với *' + name(a.p) + '*';
            case 'compass': return 'ở đâu đó phía *' + ({ N: 'bắc', S: 'nam', W: 'tây', E: 'đông' })[a.d] + '* của ' + name(a.p);
            case 'corner': return 'ở *góc* một căn phòng';
            case 'border': return 'ở *' + ({ top: 'hàng trên cùng', bottom: 'hàng dưới cùng', left: 'cột ngoài cùng bên trái', right: 'cột ngoài cùng bên phải' })[a.s] + '*';
        }
        return '?';
    }
    function phrase(P, ch, a) { return TX().lang() === 'vi' ? phraseVI(P, ch, a) : phraseEN(P, ch, a); }
    /** Câu lời khai đầy đủ của nhân vật i (có dấu *đậm*; MNText.plain bỏ dấu). */
    function clueText(P, i) {
        var ch = P.chars[i];
        if (ch.atoms.length === 1 && ch.atoms[0].t === 'victim') return phrase(P, ch, ch.atoms[0]);
        var parts = [];
        for (var k = 0; k < ch.atoms.length; k++) parts.push(phrase(P, ch, ch.atoms[k]));
        return pron(ch) + ' ' + parts.join(TX().lang() === 'vi' ? ' và ' : ' and ') + '.';
    }

    return { prepare: prepare, evalUnary: evalUnary, evalPair: evalPair, isPair: isPair, verify: verify, clueState: clueState,
             murdererOf: murdererOf, clueText: clueText, rc: rc, pron: pron, YOUNG_VI: YOUNG_VI };
})();
