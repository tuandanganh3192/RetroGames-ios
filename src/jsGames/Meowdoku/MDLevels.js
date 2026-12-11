// FILE: src/jsGames/Meowdoku/MDLevels.js
/**
 * MDLevels — kho đề Meowdoku + tiện ích bàn cờ thuần mà bộ chọn đề (MDSelect) dùng. Port từ Meowdoku 1.19.1 (đường dẫn
 * tính từ project\ = res://):
 *   scripts/module/bank/model/bank_data.gd (BankData: get_levels / *_by_tier / lk_style / gc / lk_modified / sp / lk / onefish),
 *   scripts/module/gameplay/model/level_data.gd (apply_transform, compose_puzzle_id, compute_prefill, LK_MOD_RESERVED),
 *   scripts/module/gameplay/core/level_generator.gd:11-209 (compute_color_map / compute_color_map_with_seed, bảng RGB),
 *   scripts/module/gameplay/core/queendoku_core.gd:14-42, :121-155 (find_conflicts / is_complete / validate_solution_entry).
 *
 * DỮ LIỆU: res/Meowdoku/levels/<bank>.txt do tools/md_levels.py sinh (chỉ phần người chơi mới nhóm control chạm tới; tool
 * tự kiểm mọi pool chạm được trùng khớp kho gốc). Nạp lười qua jsb.fileUtils.getStringFromFile, parse một lần rồi cache.
 *   dòng 1 "MDL1|<bank>", rồi từng nhóm "@<rank | levels>|<số đề>" + mỗi đề một dòng
 *   "<regions base36 hàng trước>|<cột lời giải base36 từng hàng>|<_pid_h 16 hex + 8 số _pid_s>|<tier N/H><'v' = batch v113>
 *    [|k=v;k=v]" với k: i = chỉ số gốc 1-based, r, m = maxR, c = colorMap, s = spRegion, p = patternRegions, t = pattern.
 * Đề thô (raw) = {_rm, _sol, _n, _pid_h, _pid_s, tier, batch, r?, maxR?, _i?, size?, colorMap?, spRegion?,
 * patternRegions?, pattern?}; decode(raw) -> dict đúng dạng entry gốc: regionMap (mảng 2D int), solution (mảng cột theo
 * hàng, int), r / maxR / tier / batch / _pid_h / _pid_s / size / colorMap / spRegion / patternRegions / pattern (khoá nào gốc
 * có mới có). toPuzzle -> {regions: 2D int, solution: 2D bool} như _puzzle của game_page.gd:1767-1770.
 * Đề rank-bank (bankData / LKStyle / GC / OneFish) mang r = rank của nhóm (đã soát: r gốc luôn bằng khoá nhóm).
 * Không mang: seed, rating, steps, r1..r5, stepHist... — chỉ để log / debug (game_page.gd:1659, base_game_page.gd:8374-8379).
 */
var MDLevels = (function () {
    var DIR = 'res/Meowdoku/levels/';
    var TRANSFORM_COUNT = 8;                                               // level_data.gd:95
    var SUFFIX_NAMES = ['', 'r90', 'r180', 'r270', 'h', 'hr90', 'hr180', 'hr270'];   // level_data.gd:154-157
    var LK_MOD_RESERVED = [20, 30, 53, 71, 72, 75, 114, 141, 164];       // level_data.gd:85 (1-based)
    var PREFILL_LEVEL_MAX = 10;                                            // level_data.gd:55
    // level_generator.gd:33-37 (12 màu, thứ tự chỉ số màu)
    var RGB = [
        [230, 168, 193], [193, 101, 138], [145, 121, 209], [254, 160, 236],
        [255, 169, 108], [227, 186, 70], [97, 130, 181], [166, 190, 216],
        [105, 188, 230], [70, 179, 176], [172, 217, 148], [171, 109, 70]
    ];
    var CAT = 1;                                                           // cell_state.gd:34 (EMPTY 0, CAT 1)

    var _banks = {};     // tên bank -> {g: {nhóm: [raw]}, keys: [nhóm theo thứ tự file]}
    var _memo = {};      // kết quả lọc theo tier / cỡ

    // ------------------------------------------------------------------ nạp + parse
    function _b36(code) { return code < 58 ? code - 48 : code - 87; }      // '0'..'9' | 'a'..'z'

    function _ints(s) {
        if (s === '') return [];
        var a = s.split(','), out = [];
        for (var i = 0; i < a.length; i++) out.push(parseInt(a[i], 10));
        return out;
    }

    function _parseLine(line, rank, isList) {
        var f = line.split('|');
        var rm = f[0], n = Math.round(Math.sqrt(rm.length)), pid = f[2], fl = f[3] || '';
        var e = {
            _rm: rm, _sol: f[1], _n: n, _pid_h: pid.substr(0, 16), _pid_s: [],
            tier: fl.indexOf('N') >= 0 ? 'N' : (fl.indexOf('H') >= 0 ? 'H' : ''),
            batch: fl.indexOf('v') >= 0 ? 'v113' : ''
        };
        for (var i = 16; i < pid.length; i++) e._pid_s.push(pid.charCodeAt(i) - 48);
        if (rank > 0) e.r = rank;
        if (isList) e.size = n;                       // SP / LK / LKModified gốc có khoá size
        if (f.length > 4 && f[4] !== '') {
            var kv = f[4].split(';');
            for (var k = 0; k < kv.length; k++) {
                var p = kv[k].indexOf('='), key = kv[k].substr(0, p), val = kv[k].substr(p + 1);
                if (key === 'i') e._i = parseInt(val, 10);
                else if (key === 'r') e.r = parseInt(val, 10);
                else if (key === 'm') e.maxR = parseInt(val, 10);
                else if (key === 'c') e.colorMap = _ints(val);
                else if (key === 's') e.spRegion = _ints(val);
                else if (key === 'p') e.patternRegions = _ints(val);
                else if (key === 't') e.pattern = val;
            }
        }
        return e;
    }

    function _parse(name, text) {
        var b = { g: {}, keys: [] };
        if (!text) return b;
        var lines = text.split('\n'), cur = null, rank = 0, isList = false;
        if (lines[0].indexOf('MDL1|') !== 0) {
            cc.log('MDLevels: sai dinh dang ' + name);
            return b;
        }
        for (var i = 1; i < lines.length; i++) {
            var ln = lines[i];
            if (ln.length && ln.charCodeAt(ln.length - 1) === 13) ln = ln.substr(0, ln.length - 1);
            if (!ln) continue;
            if (ln.charAt(0) === '@') {
                var key = ln.substr(1, ln.indexOf('|') - 1);
                cur = b.g[key] = [];
                b.keys.push(key);
                isList = key === 'levels';
                rank = isList ? 0 : parseInt(key, 10);
                continue;
            }
            if (cur) cur.push(_parseLine(ln, rank, isList));
        }
        return b;
    }

    function bank(name) {
        if (_banks.hasOwnProperty(name)) return _banks[name];
        var path = DIR + name + '.txt', text = '';
        var fu = typeof jsb !== 'undefined' && jsb.fileUtils ? jsb.fileUtils : null;
        // bank không ship (vd 11x11, LKStyle 7x7) = file gốc không có -> mảng rỗng như BankData (bank_data.gd:30-31)
        if (fu && (!fu.isFileExist || fu.isFileExist(path))) text = fu.getStringFromFile(path) || '';
        _banks[name] = _parse(name, text);
        return _banks[name];
    }

    function group(name, key) {
        var g = bank(name).g[String(key)];
        return g || [];
    }

    function _byTier(arr, tier, memoKey) {
        if (_memo.hasOwnProperty(memoKey)) return _memo[memoKey];
        var out = [];
        for (var i = 0; i < arr.length; i++) if (arr[i].tier === tier) out.push(arr[i]);
        _memo[memoKey] = out;
        return out;
    }

    function _sq(sz) { return sz + 'x' + sz; }

    // ------------------------------------------------------------------ BankData (bank_data.gd)
    function getLevels(sz, rank) { return group('bankData' + _sq(sz), rank); }                         // :63-65
    function getLevelsByTier(sz, rank, tier) {                                                            // :72-78
        return _byTier(getLevels(sz, rank), tier, 'R|' + sz + '|' + rank + '|' + tier);
    }
    function getLkStyleLevels(sz, rank) { return group('bankDataLKStyle' + _sq(sz), rank); }           // :165-169
    function getLkStyleLevelsByTier(sz, rank, tier) {                                                     // :176-183
        return _byTier(getLkStyleLevels(sz, rank), tier, 'L|' + sz + '|' + rank + '|' + tier);
    }
    function getGcLevels(sz, rank) { return group('bankDataGC' + _sq(sz), rank); }                     // :236-244 (lọc r)
    function getGcLevelsByTier(sz, rank, tier) {                                                          // :251-256
        return _byTier(getGcLevels(sz, rank), tier, 'G|' + sz + '|' + rank + '|' + tier);
    }
    // LKModified: chỉ ship cỡ 8-10 ngoài LK_MOD_RESERVED; chỉ số gốc ở raw._i (build_pools lọc theo i + 1, level_data.gd:288-290)
    function getLkModifiedLevels() { return group('bankDataLKModified', 'levels'); }                  // :94-101
    function _byIndex(list, index1) {
        for (var i = 0; i < list.length; i++) if (list[i]._i === index1) return list[i];
        return null;
    }
    function getSpLevels() { return group('bankDataSP', 'levels'); }                                  // :353-355 (đã lọc)
    function getSpLevel(index1) { return _byIndex(getSpLevels(), index1); }
    function getLkLevels() { return group('bankDataLK', 'levels'); }                                  // :107-114 (đã lọc)
    function getLkLevel(index1) { return _byIndex(getLkLevels(), index1); }
    function getOnefishLevels(sz, rank) { return group('bankDataOneFish' + _sq(sz), rank); }           // :324-332
    function getOnefishSizes() {                                                                          // :298-305
        var out = [], all = [7, 8, 9, 10];
        for (var i = 0; i < all.length; i++) if (bank('bankDataOneFish' + _sq(all[i])).keys.length) out.push(all[i]);
        return out;
    }
    function getOnefishRanks(sz) {                                                                        // :310-321
        var out = [], b = bank('bankDataOneFish' + _sq(sz));
        for (var r = 1; r <= 5; r++) if (b.g[String(r)] && b.g[String(r)].length) out.push(r);
        return out;
    }

    // ------------------------------------------------------------------ giải mã
    function regionMap(raw) {
        var n = raw._n, s = raw._rm, out = [], k = 0;
        for (var r = 0; r < n; r++) {
            var row = [];
            for (var c = 0; c < n; c++) row.push(_b36(s.charCodeAt(k++)));
            out.push(row);
        }
        return out;
    }

    function solution(raw) {
        var s = raw._sol, out = [];
        for (var i = 0; i < s.length; i++) out.push(_b36(s.charCodeAt(i)));
        return out;
    }

    // raw -> dict mới đúng dạng entry gốc (= entry.duplicate() của pick_at / special_provider, mảng là bản sao riêng)
    function decode(raw) {
        var e = { regionMap: regionMap(raw), solution: solution(raw), _pid_h: raw._pid_h, _pid_s: raw._pid_s.slice() };
        if (raw.tier) e.tier = raw.tier;
        if (raw.batch) e.batch = raw.batch;
        if (raw.r !== undefined) e.r = raw.r;
        if (raw.maxR !== undefined) e.maxR = raw.maxR;
        if (raw.size !== undefined) e.size = raw.size;
        if (raw.colorMap) e.colorMap = raw.colorMap.slice();
        if (raw.spRegion) e.spRegion = raw.spRegion.slice();
        if (raw.patternRegions) e.patternRegions = raw.patternRegions.slice();
        if (raw.pattern !== undefined) e.pattern = raw.pattern;
        return e;
    }

    // solution 1D (cột theo hàng) -> 2D bool (game_page.gd:1959-1967, :1709-1717)
    function solution2d(sol1d, sz) {
        var out = [];
        for (var r = 0; r < sz; r++) {
            var row = [];
            for (var c = 0; c < sz; c++) row.push(false);
            if (r < sol1d.length) row[sol1d[r] | 0] = true;
            out.push(row);
        }
        return out;
    }

    // 2D bool -> cột theo hàng; hàng không có ô đúng -> fallback (game_page.gd:3191-3200 dùng 0, :4820-4827 dùng -1)
    function solution1d(sol2d, fallback) {
        var out = [];
        for (var r = 0; r < sol2d.length; r++) {
            var col = fallback;
            for (var c = 0; c < sol2d[r].length; c++) if (sol2d[r][c]) { col = c; break; }
            out.push(col);
        }
        return out;
    }

    function intRegions(rm) {
        var out = [];
        for (var r = 0; r < rm.length; r++) {
            var row = [];
            for (var c = 0; c < rm[r].length; c++) row.push(rm[r][c] | 0);
            out.push(row);
        }
        return out;
    }

    function toPuzzle(rm, sol1d, sz) { return { regions: intRegions(rm), solution: solution2d(sol1d, sz) }; }

    // ------------------------------------------------------------------ biến hình (level_data.gd:98-137)
    // t = 0..7: mirror = t / 4 (1 = lật ngang), rot = t % 4 lần xoay 90°. Trả [regionMap mới, solution mới].
    function applyTransform(rm, sol, sz, t) {
        var mirror = Math.floor(t / 4), rot = t % 4, r, c, i, newRm, newSol, row;
        if (mirror === 1) {
            newRm = [];
            for (r = 0; r < sz; r++) {
                row = [];
                for (c = 0; c < sz; c++) row.push(rm[r][sz - 1 - c]);
                newRm.push(row);
            }
            newSol = [];
            for (r = 0; r < sz; r++) newSol.push(sz - 1 - sol[r]);
            rm = newRm;
            sol = newSol;
        } else if (mirror === 2) {                      // lật dọc (:116-123) — t < 8 không tới
            newRm = [];
            for (r = 0; r < sz; r++) newRm.push(rm[sz - 1 - r].slice());
            newSol = sol.slice();
            newSol.reverse();
            rm = newRm;
            sol = newSol;
        }
        for (i = 0; i < rot; i++) {
            newRm = [];
            for (r = 0; r < sz; r++) {
                row = [];
                for (c = 0; c < sz; c++) row.push(rm[sz - 1 - c][r]);
                newRm.push(row);
            }
            newSol = [];
            for (r = 0; r < sz; r++) newSol.push(0);
            for (r = 0; r < sz; r++) newSol[sol[r]] = sz - 1 - r;
            rm = newRm;
            sol = newSol;
        }
        return [rm, sol];
    }

    // level_data.gd:191-194
    function composePuzzleId(sz, hash16, suffixIndex) {
        if (suffixIndex <= 0 || suffixIndex >= SUFFIX_NAMES.length) return sz + '_' + hash16;
        return sz + '_' + hash16 + '_' + SUFFIX_NAMES[suffixIndex];
    }

    // level_data.gd:60-82 — ô gợi sẵn màn 1-10: L>=7 chọn vùng 1 ô, L<7 vùng > 1 ô; trả [r, c] hoặc []
    function computePrefill(level, rm, sol, sz) {
        if (level < 1 || level > PREFILL_LEVEL_MAX) return [];
        var wantOne = level >= 7, area = {}, r, c, rid;
        for (r = 0; r < sz; r++) for (c = 0; c < sz; c++) {
            rid = rm[r][c];
            area[rid] = (area[rid] || 0) + 1;
        }
        for (r = 0; r < sz; r++) {
            c = sol[r];
            var a = area[rm[r][c]] || 0;
            if (wantOne && a === 1) return [r, c];
            else if (!wantOne && a > 1) return [r, c];
        }
        if (sz > 0 && sol.length > 0) return [0, sol[0]];
        return [];
    }

    /*
     * PANDOKU 05/11 (anh: "mới level 2 đã phải suy luận hơi nhiều. sửa để level 1-5 đủ dễ, số ô thì vẫn như hiện tại"):
     * màn 1..EASY_LEVEL_MAX phải giải được CHỈ bằng "màu còn đúng 1 ô" — sau mỗi gấu gạch hàng, cột, màu và 8 ô quanh nó,
     * luôn có một màu chưa có gấu chỉ còn một ô. Đề màn 2 (5x5) / 4 (6x6) cần thêm suy luận hàng ("hàng nào cũng phải có
     * gấu" — anh thấy không thuyết phục) -> thêm gấu gợi sẵn: ô lời giải mở khoá được nhiều bước nhất (duyệt theo hàng, tất
     * định) cho tới khi giải dễ được. Màn 1 / 3 / 5 dễ sẵn nên giữ nguyên một ô gợi sẵn.
     */
    var EASY_LEVEL_MAX = 5;
    /** Số gấu đặt được (kể cả givens) chỉ bằng "màu còn đúng 1 ô". rm 2D id vùng, sol cột lời giải theo hàng. */
    function _easyPlaced(rm, sol, sz, givens) {
        var cat = [], r, c, k, placed = 0;
        for (r = 0; r < sz; r++) { cat.push([]); for (c = 0; c < sz; c++) cat[r].push(false); }
        for (k = 0; k < givens.length; k++) {
            if (!cat[givens[k][0]][givens[k][1]]) { cat[givens[k][0]][givens[k][1]] = true; placed++; }
        }
        while (placed < sz) {
            var row = {}, col = {}, reg = {}, cand = {}, cnt = {}, found = null;
            for (r = 0; r < sz; r++) for (c = 0; c < sz; c++) if (cat[r][c]) { row[r] = 1; col[c] = 1; reg[rm[r][c]] = 1; }
            for (r = 0; r < sz; r++) for (c = 0; c < sz; c++) {
                k = rm[r][c];
                if (reg[k] || row[r] || col[c] || _touchesCat(cat, sz, r, c)) continue;
                cnt[k] = (cnt[k] || 0) + 1;
                cand[k] = [r, c];
            }
            for (k in cnt) if (cnt.hasOwnProperty(k) && cnt[k] === 1) { found = cand[k]; break; }
            if (!found || sol[found[0]] !== found[1]) return placed;
            cat[found[0]][found[1]] = true;
            placed++;
        }
        return placed;
    }
    function _touchesCat(cat, sz, r, c) {
        for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
            var rr = r + dr, cc = c + dc;
            if ((dr || dc) && rr >= 0 && rr < sz && cc >= 0 && cc < sz && cat[rr][cc]) return true;
        }
        return false;
    }
    /** Mọi ô gợi sẵn của màn: [computePrefill] + gấu thêm cho màn dễ (1..EASY_LEVEL_MAX). Mảng [[r, c], ...]. */
    function prefillList(level, rm, sol, sz) {
        var pf = computePrefill(level, rm, sol, sz), out = pf.length ? [pf] : [];
        if (level < 1 || level > EASY_LEVEL_MAX || !sz || sol.length !== sz) return out;
        var placed = _easyPlaced(rm, sol, sz, out);
        while (placed < sz) {
            var best = null, bestN = -1;
            for (var r = 0; r < sz; r++) {
                var c = sol[r], dup = false;
                for (var i = 0; i < out.length; i++) if (out[i][0] === r && out[i][1] === c) dup = true;
                if (dup) continue;
                var n = _easyPlaced(rm, sol, sz, out.concat([[r, c]]));
                if (n > bestN) { bestN = n; best = [r, c]; }
            }
            if (!best) break;
            out.push(best);
            placed = bestN;
        }
        return out;
    }

    // nl_11709_strategy.gd:283-293
    function countSingleRegions(rm, sz) {
        var cnt = {}, keys = [], r, c, v, single = 0;
        for (r = 0; r < sz; r++) for (c = 0; c < sz; c++) {
            v = rm[r][c] | 0;
            if (!cnt.hasOwnProperty(v)) { cnt[v] = 0; keys.push(v); }
            cnt[v]++;
        }
        for (r = 0; r < keys.length; r++) if (cnt[keys[r]] === 1) single++;
        return single;
    }

    // ------------------------------------------------------------------ luật bàn (queendoku_core.gd)
    function findConflicts(board, size, regions) {                     // :14-42 -> {"r,c": true}
        var pieces = [], errors = {}, r, c, i, j;
        for (r = 0; r < size; r++) for (c = 0; c < size; c++) if (board[r][c] === CAT) pieces.push([r, c]);
        for (i = 0; i < pieces.length; i++) for (j = i + 1; j < pieces.length; j++) {
            var a = pieces[i], b = pieces[j];
            var hit = a[0] === b[0] || a[1] === b[1] || (Math.abs(a[0] - b[0]) <= 1 && Math.abs(a[1] - b[1]) <= 1) ||
                regions[a[0]][a[1]] === regions[b[0]][b[1]];
            if (hit) {
                errors[a[0] + ',' + a[1]] = true;
                errors[b[0] + ',' + b[1]] = true;
            }
        }
        return errors;
    }

    function isComplete(board, size, regions) {                        // :121-129
        var n = 0, r, c;
        for (r = 0; r < size; r++) for (c = 0; c < size; c++) if (board[r][c] === CAT) n++;
        if (n !== size) return false;
        for (var k in findConflicts(board, size, regions)) if (k) return false;
        return true;
    }

    function validateSolutionEntry(entry, size) {                      // :138-155
        var regions = entry.regionMap || [], sol = entry.solution || [], board = [], r, c;
        if (regions.length !== size || sol.length !== size) return false;
        for (r = 0; r < size; r++) {
            var row = [];
            for (c = 0; c < size; c++) row.push(0);
            board.push(row);
        }
        for (r = 0; r < size; r++) {
            c = sol[r] | 0;
            if (c < 0 || c >= size) return false;
            board[r][c] = CAT;
        }
        return isComplete(board, size, regions);
    }

    // ------------------------------------------------------------------ màu vùng (level_generator.gd:11-209)
    function _adjacency(size, regions) {                               // :15-31 — kề phải / dưới khác vùng
        var adj = [], keys = [], r, c, ri, rj;
        for (r = 0; r < size; r++) { adj.push({}); keys.push([]); }
        function link(a, b) {
            if (!adj[a].hasOwnProperty(b)) { adj[a][b] = true; keys[a].push(b); }
        }
        for (r = 0; r < size; r++) for (c = 0; c < size; c++) {
            ri = regions[r][c];
            if (c + 1 < size) {
                rj = regions[r][c + 1];
                if (rj !== ri) { link(ri, rj); link(rj, ri); }
            }
            if (r + 1 < size) {
                rj = regions[r + 1][c];
                if (rj !== ri) { link(ri, rj); link(rj, ri); }
            }
        }
        return keys;      // keys[ri] = danh sách vùng kề (thứ tự chèn của Dictionary)
    }

    // tô tham lam theo thứ tự order: mỗi vùng lấy màu chưa dùng xa nhất (Euclid RGB) so với màu các vùng kề đã tô,
    // hoà thì lấy chỉ số nhỏ (so sánh > ngặt); không có vùng kề đã tô -> min_dist = INF -> màu chưa dùng đầu tiên (:54-79)
    function _greedy(size, adj, order) {
        var map = [], used = {}, i, k, ci;
        for (i = 0; i < size; i++) map.push(-1);
        for (i = 0; i < order.length; i++) {
            var ri = order[i], adjColors = [], seen = {};
            for (k = 0; k < adj[ri].length; k++) {
                var cm = map[adj[ri][k]];
                if (cm >= 0 && !seen[cm]) { seen[cm] = true; adjColors.push(cm); }
            }
            var best = 0, bestDist = -1;
            for (ci = 0; ci < RGB.length; ci++) {
                if (used[ci]) continue;
                var minDist = Infinity;
                for (k = 0; k < adjColors.length; k++) {
                    var a = RGB[ci], b = RGB[adjColors[k]];
                    var dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2];
                    var d = Math.sqrt(dr * dr + dg * dg + db * db);
                    if (d < minDist) minDist = d;
                }
                if (adjColors.length === 0) minDist = Infinity;
                if (minDist > bestDist) { bestDist = minDist; best = ci; }
            }
            map[ri] = best;
            used[best] = true;
        }
        return map;
    }

    function computeColorMap(size, regions) {                          // :11-81 — thứ tự: bậc kề giảm dần, rồi chỉ số tăng
        var adj = _adjacency(size, regions), order = [], i;
        for (i = 0; i < size; i++) order.push(i);
        order.sort(function (a, b) {
            var da = adj[a].length, db = adj[b].length;
            return da !== db ? db - da : a - b;
        });
        return _greedy(size, adj, order);
    }

    // :144-209 — seed 0 = computeColorMap; khác 0: xáo order bằng LCG (a 1664525, c 1013904223, & 0x7FFFFFFF).
    // Số nhân < 2^31 * 1664525 < 2^53 nên phép tính trên double của JS chính xác; & 2147483647 = % 2^31 với số không âm.
    function computeColorMapWithSeed(size, regions, seed) {
        seed = seed | 0;
        if (seed === 0) return computeColorMap(size, regions);
        var adj = _adjacency(size, regions), order = [], i;
        for (i = 0; i < size; i++) order.push(i);
        var rng = (seed * 1664525 + 1013904223) % 2147483648;
        if (rng < 0) rng += 2147483648;
        for (i = size - 1; i > 0; i--) {
            rng = (rng * 1664525 + 1013904223) % 2147483648;
            var j = rng % (i + 1), tmp = order[i];
            order[i] = order[j];
            order[j] = tmp;
        }
        return _greedy(size, adj, order);
    }

    return {
        TRANSFORM_COUNT: TRANSFORM_COUNT,
        SUFFIX_NAMES: SUFFIX_NAMES,
        LK_MOD_RESERVED: LK_MOD_RESERVED,
        RGB: RGB,
        // dữ liệu
        bank: bank,
        group: group,
        getLevels: getLevels,
        getLevelsByTier: getLevelsByTier,
        getLkStyleLevels: getLkStyleLevels,
        getLkStyleLevelsByTier: getLkStyleLevelsByTier,
        getGcLevels: getGcLevels,
        getGcLevelsByTier: getGcLevelsByTier,
        getLkModifiedLevels: getLkModifiedLevels,
        getSpLevels: getSpLevels,
        getSpLevel: getSpLevel,
        getLkLevels: getLkLevels,
        getLkLevel: getLkLevel,
        getOnefishLevels: getOnefishLevels,
        getOnefishSizes: getOnefishSizes,
        getOnefishRanks: getOnefishRanks,
        // giải mã
        decode: decode,
        regionMap: regionMap,
        solution: solution,
        solution2d: solution2d,
        solution1d: solution1d,
        intRegions: intRegions,
        toPuzzle: toPuzzle,
        // bàn
        applyTransform: applyTransform,
        composePuzzleId: composePuzzleId,
        computePrefill: computePrefill,
        prefillList: prefillList,
        EASY_LEVEL_MAX: EASY_LEVEL_MAX,
        countSingleRegions: countSingleRegions,
        findConflicts: findConflicts,
        isComplete: isComplete,
        validateSolutionEntry: validateSolutionEntry,
        computeColorMap: computeColorMap,
        computeColorMapWithSeed: computeColorMapWithSeed
    };
})();
