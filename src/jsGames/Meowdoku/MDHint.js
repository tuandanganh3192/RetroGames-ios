// FILE: src/jsGames/Meowdoku/MDHint.js
/**
 * MDHint — máy gợi ý Meowdoku 1.19.1, port gần nguyên văn (logic thuần, không đụng cocos / localStorage):
 *   HE  = scripts/module/gameplay/core/hint_engine.gd (hàm tĩnh thuần);
 *   BGP = scripts/module/game/view/base_game_page.gd: nút Hint `_on_hint_btn_pressed` (:7952-8097), mô tả + tên màu
 *         (:7653-7796), ô sáng (:4122-4334), áp dụng (:4337-4385, :8101-8192), chi tiết chuỗi (:7837-7920), nhắc nhàn
 *         rỗi (:384-391, :2031-2064, :2843-2850); HO = scripts/module/game/view/hint_overlay.gd:32-96 (nhãn + chữ + Detail).
 * Nhóm control: hint_func = 0 (R1_mark không gộp màu, không R3b/R4b — vẫn giữ tham số includeRegion / enableReverse
 * của HE cho test gốc), region_color = 2 (tên màu = màu gần nhất, hex = màu vùng darkened(0.28)).
 * Tutorial nu_guide = 0 KHÔNG gọi máy (chỉ nu_guide = 2 gọi, tutorial_page.gd:1318-1344 → không port).
 * Bỏ (không có đường chạy thật): find_region_mark_hint (HE:180-199, chỉ test gọi), compute_is_hidden_single_l1 + 8 hàm
 * phụ (HE:620-760, không ai gọi), compute_strategy_sequence (HE:1044-1081, không ai gọi).
 *
 * Bàn: board[r][c] = CellState gốc (MDHint.CellState). Các find* / compute* nhận bàn ĐÃ GẬP (MDHint.fold);
 * regions[r][c] = id vùng 0..size-1; solution[r][c] = bool (MDHint.solFromCols đổi mảng cột 1D của bank).
 * Ô = {x: hàng, y: cột} (Vector2i(x, y) của gốc). Kết quả find* giữ ĐÚNG khoá Dictionary gốc:
 *   findMarkHint  {found, strategy:'R1_mark', cell, cat_cell, unit_cells[, description khi includeRegion]}
 *   findR1Hint    {found, cell, unit_type:'full_line'|'row'|'col'|'region', unit_index, unit_cells} — KHÔNG có
 *                 strategy (gốc vậy: view đọc là '', Apply đọc là 'R1')
 *   findR2Hint    {found, strategy:'R2', mode:'r2a_row'|'r2a_col'|'r2b_row'|'r2b_col', description (chữ Trung của
 *                 máy, view luôn thay), region, row, col, highlight_cells}
 *   findR3R4Hint  {found, strategy:'R3'|'R4'|'R3b'|'R4b', description, regions, highlight_cells, locked_rows, locked_cols}
 *   findChainHint {found, strategy:'R4_chain'|'R5_chain', description, cell, unit_cells:[cell],
 *                 chain:{depth, steps:[ô], contra_type:'row'|'col'|'region', contra_index}}
 *   không thấy: {found: false}
 *
 * MDHint.next(rawBoard, size, regions, solution, opts) = trọn quyết định của `_on_hint_btn_pressed` (BGP:7952-8097).
 *   rawBoard: bàn THÔ (chưa gập) như board_view.get_cell_state(); size; regions; solution 2D bool.
 *   opts (đều tuỳ chọn, mặc định = control / không chặn):
 *     palette          mảng hex màu đang hiện theo id vùng (palette[g] = PALETTE[color_map[g] % 12]); thiếu thì
 *     colorMap         mảng chỉ số bảng màu theo id vùng (board_view.gd:1588-1598); thiếu cả hai: PALETTE[g % 12]
 *     hintFunc         giá trị A/B hint_func (control 0; 1 gộp màu, 2 R3b/R4b, 3 cả hai — hint_func_config.gd:17-39)
 *     bankSp           _level_config.bank_sp (BGP:8006; chết ở gốc — khoá không bao giờ đặt ở tầng ngoài)
 *     entryAnimPlaying, toolBtnsLocked, hintCooldown, mouseToolBusy   chặn im (BGP:7953-7954)
 *     draftMode, isComplete, wrongGuessPending                        bỏ sau khi đã ghi click (BGP:7961-7964)
 *     free             _is_free_kind(HINT) (BGP:796-819; control: luôn false)
 *     hintCount        GameState.get_tool_count('hint'); không truyền = không xét kho (BGP:7966)
 *   Trả về Dictionary _hint_data của gốc (khoá như trên + những khoá luồng thêm: contra_cells, wrong_mark, description
 *   đã làm giàu, unit_cells của chuỗi độ sâu 0) cộng hai khoá riêng của bản port:
 *     status  'blocked' (:7953-7954 không làm gì cả) | 'skip' (:7961-7964) | 'reward' (:7966-7968 xin quảng cáo
 *             thưởng +1 Hint) | 'none' (:8004-8008 không thấy, KHÔNG trừ lượt) | 'locate' (:8006-8007 bank_sp →
 *             _on_locate_btn_pressed) | 'show' (đã thấy). Mọi status trừ 'blocked': trang chạy dye_at_hint_use + track
 *             click + _reset_idle_hint (:7955-7957, = MDHint.idleReset); 'none' / 'locate' / 'show': thêm thống kê
 *             hint_used (:7969-7970); 'show': set_hint_cells(ui.board_hint_cells, ui.board_key_cell), _consume_tool(HINT)
 *             (:8028, lượt mất NGAY, overlay không có nút huỷ), âm USE_HINT, đánh dấu màn bẩn + DDA (:8029-8033),
 *             play_r2_preview_cell(ui.board_preview_cells), _destroy_banner, overlay + ô tạm (:8095-8097).
 *             Không thấy → found false.
 *     ui (chỉ khi 'show'):
 *       label        chữ StrategyLabel (HO:34-70) — chỉ hiện ở bản debug (HO:100)
 *       text         chữ BBCode DescLabel hiện ra (HO:32-88 sau _enrich_hint_description BGP:7762-7796 + :8079-8091)
 *       detail       nút Detail hiện (HO:90-96: chuỗi có >= 1 bước)
 *       detail_text  chữ sau khi bấm Detail: HINT_CONTRA_UNIT % đơn vị (BGP:7844-7852); '' nếu không có Detail
 *       detail_cells ô bàn nháy play_hint khi bấm Detail: set_hint_cells(các ô bước, ô giả định) (BGP:7890-7893)
 *       detail_steps [{cell, label:'?'|'1'..'n'|'x', color, kind:'prompt_cat'|'x', delay}] ô tạm lớp 12, cách 0,05 s
 *                    (BGP:7879-7920; nhãn số KHÔNG vẽ — _add_chain_marker :7800 không ai gọi)
 *       board_hint_cells ô bàn nháy play_hint = đối số 1 của BoardView.set_hint_cells (BGP:8009-8027, :8064)
 *       board_key_cell   đối số 2 của set_hint_cells (board_view.gd:1568-1577 chỉ lưu, _draw không vẽ)
 *       board_preview_cells ô bàn chạy play_r2_preview() ngay (BGP:8058, chuỗi độ sâu 0)
 *       highlights   [{cell, kind, delay}] ô tạm lớp 11 theo đúng thứ tự sinh (BGP:4122-4258): kind 'copy' (bản sao
 *                    tĩnh trên lớp tối), 'hint' (play_hint lặp), 'prompt_cat' (play_prompt_cat), 'x' (play_r2_preview(delay))
 *       apply        = MDHint.applyPlan(hint, rawBoard, size, regions) lúc hiện (bàn không đổi khi overlay mở:
 *                    BGP:4398-4399); Apply thật nên gọi lại applyPlan trên bàn lúc bấm.
 * MDHint.applyPlan(hint, rawBoard, size, regions) = `_on_hint_applied` (BGP:8135-8192) không tác dụng phụ:
 *   {mark:[ô → MARK theo đúng thứ tự ghi], empty:[ô → EMPTY (X sai, rung HINT_CLEAR)], cat: ô → CAT | null,
 *    cooldown: giây khoá nút Hint (0,8 R1 / 0,5 còn lại)}. Mọi ô đi qua set_cell_state(..., ChangeSource.HINT).
 */
var MDHint = (function () {
    // cell_state.gd:34
    var EMPTY = 0, CAT = 1, MARK = 2, ERROR = 3, DRAFT_CROSS = 4, DRAFT_CAT = 5, LOCKED_MARK = 6;
    var CellState = { EMPTY: 0, CAT: 1, MARK: 2, ERROR: 3, DRAFT_CROSS: 4, DRAFT_CAT: 5, LOCKED_MARK: 6 };

    // Hằng thời gian / lớp của luồng (UI tự chạy hoạt cảnh, đây chỉ là số gốc)
    var K = {
        COOLDOWN_R1: 0.8,           // BGP:8180-8183 sau Apply R1 (không phải X sai)
        COOLDOWN: 0.5,              // BGP:8180 mọi loại khác
        STAGGER_R1: 0.04,           // BGP:4182 X xem trước của ô cùng đơn vị R1
        STAGGER_R1_MARK: 0.06,      // BGP:4162
        STAGGER_R3: 0.06,           // BGP:4204 (R3/R4), :4231 (R3b/R4b)
        STAGGER_CONTRA: 0.08,       // BGP:4241 chuỗi độ sâu 0
        STAGGER_R2: 0.1,            // BGP:4256
        DETAIL_STEP: 0.05,          // BGP:7920 khoảng cách sinh ô tạm khi bấm Detail
        DETAIL_COLORS: { hypo: '#ef4444', step: '#f59e0b', contra: '#dc2626' },   // BGP:7882-7887 (không vẽ)
        R2_PREVIEW_DELAY: 0.317,    // cell_view.gd:2498 PromptCrossOut chạy sau 0,317 s + delay
        R2_PREVIEW_BG_FADE: 0.2,    // cell_view.gd:2497
        HINT_ALPHA_MIN: 50.0 / 255.0,   // cell_view.gd:61 nháy play_hint: alpha 50/255 <-> 1
        HINT_HALF_CYCLE: 0.65,      // cell_view.gd:62 nửa chu kỳ
        HINT_FADE_OUT: 0.12,        // cell_view.gd:63 play_hide_hint
        OVERLAY_ALPHA: 0.75,        // hint_overlay.gd:113 nền tối
        OVERLAY_FADE: 0.3,          // hint_overlay.gd:113
        SPACING_TO_BOARD: 15,       // hint_overlay.gd:4 banner trên bàn / nút dưới bàn
        HIGHLIGHT_LAYER: 11,        // BGP:4129 CanvasLayer ô tạm
        DETAIL_LAYER: 12,           // BGP:7897
        CHAIN_R4_MAX_DEPTH: 2,      // HE:781 độ sâu <= 2 → R4_chain, còn lại R5_chain
        IDLE_HINT_DELAY: 20.0,      // BGP:384 _idle_hint_delay
        IDLE_HINT_REPEAT_PLAY_SEC: 10.0,   // BGP:388
        IDLE_HINT_MAX_ROUNDS: 1     // BGP:2848 mỗi màn một lần (đặt lại: game_page.gd:1626, daily_game_page.gd:402)
    };

    var _random = Math.random;

    function V(r, c) { return { x: r, y: c }; }
    function same(a, b) { return a.x === b.x && a.y === b.y; }
    function hasCell(list, cell) {
        for (var i = 0; i < list.length; i++) if (list[i].x === cell.x && list[i].y === cell.y) return true;
        return false;
    }
    function isBlank(s) { return s === EMPTY || s === DRAFT_CROSS || s === DRAFT_CAT; }   // cell_state.gd:38-39
    function copyBoard(b) {
        var out = [];
        for (var r = 0; r < b.length; r++) out.push(b[r].slice());
        return out;
    }
    function has(o, k) { return o !== null && o !== undefined && Object.prototype.hasOwnProperty.call(o, k); }
    function get(o, k, d) { return has(o, k) ? o[k] : d; }   // Dictionary.get(k, d)
    function isEmptyDict(o) {
        if (!o) return true;
        for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) return false;
        return true;
    }

    // board_view.gd:1217-1236 get_cell_state_folded_board: ERROR / LOCKED_MARK → MARK, nháp → EMPTY
    function fold(raw) {
        var out = [], r, c, s, row;
        for (r = 0; r < raw.length; r++) {
            row = [];
            for (c = 0; c < raw[r].length; c++) {
                s = raw[r][c];
                if (s === ERROR || s === LOCKED_MARK) row.push(MARK);
                else if (s === DRAFT_CROSS || s === DRAFT_CAT) row.push(EMPTY);
                else row.push(s);
            }
            out.push(row);
        }
        return out;
    }

    // mảng cột lời giải 1D của bank (sol[r] = cột) → solution[r][c] bool như _puzzle["solution"]
    function solFromCols(cols) {
        var n = cols.length, out = [], r, c, row;
        for (r = 0; r < n; r++) {
            row = [];
            for (c = 0; c < n; c++) row.push(cols[r] === c);
            out.push(row);
        }
        return out;
    }

    // ---------------------------------------------------------------- máy gợi ý (HE)

    // HE:15-24 (khối lặp lại ở R2 :504-510, R3 :257-265): hàng / cột / vùng đã có mèo
    function pieces(board, size, regions) {
        var p = { row: [], col: [], reg: [] }, r, c;
        for (r = 0; r < size; r++) { p.row.push(false); p.col.push(false); p.reg.push(false); }
        for (r = 0; r < size; r++) {
            for (c = 0; c < size; c++) {
                if (board[r][c] === CAT) { p.row[r] = true; p.col[c] = true; p.reg[regions[r][c]] = true; }
            }
        }
        return p;
    }

    // HE:202-217 _can_place: ô trống, hàng / cột / vùng chưa có mèo, 8 ô quanh không có mèo
    function canPlace(r, c, board, size, regions, p) {
        if (board[r][c] !== EMPTY) return false;
        if (p.row[r] || p.col[c] || p.reg[regions[r][c]]) return false;
        for (var dr = -1; dr <= 1; dr++) {
            for (var dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) continue;
                var nr = r + dr, nc = c + dc;
                if (nr >= 0 && nr < size && nc >= 0 && nc < size && board[nr][nc] === CAT) return false;
            }
        }
        return true;
    }

    function rowCells(r, size) { var a = []; for (var c = 0; c < size; c++) a.push(V(r, c)); return a; }   // HE:219-223
    function colCells(c, size) { var a = []; for (var r = 0; r < size; r++) a.push(V(r, c)); return a; }   // HE:225-229

    // HE:13-107 find_r1_hint: full_line → đơn hàng → đơn cột → đơn vùng (gặp đầu tiên là trả)
    function findR1Hint(board, size, regions) {
        var p = pieces(board, size, regions), r, c, rr, cc, reg, cands, unit;
        for (r = 0; r < size; r++) {                                  // HE:27-56 full_line
            if (p.row[r]) continue;
            var rowReg = regions[r][0], rowUniform = true;
            for (c = 1; c < size; c++) if (regions[r][c] !== rowReg) { rowUniform = false; break; }
            if (!rowUniform || p.reg[rowReg]) continue;
            for (c = 0; c < size; c++) {
                if (!canPlace(r, c, board, size, regions, p)) continue;
                var colUniform = true;
                for (rr = 0; rr < size; rr++) if (regions[rr][c] !== rowReg) { colUniform = false; break; }
                if (colUniform) {
                    unit = [];
                    for (rr = 0; rr < size; rr++) for (cc = 0; cc < size; cc++) if (regions[rr][cc] === rowReg) unit.push(V(rr, cc));
                    return { found: true, cell: V(r, c), unit_type: 'full_line', unit_index: rowReg, unit_cells: unit };
                }
            }
        }
        for (r = 0; r < size; r++) {                                  // HE:59-71 đơn hàng
            if (p.row[r]) continue;
            cands = [];
            for (c = 0; c < size; c++) if (canPlace(r, c, board, size, regions, p)) cands.push(V(r, c));
            if (cands.length === 1) {
                return { found: true, cell: cands[0], unit_type: 'row', unit_index: r, unit_cells: rowCells(r, size) };
            }
        }
        for (c = 0; c < size; c++) {                                  // HE:74-86 đơn cột
            if (p.col[c]) continue;
            cands = [];
            for (r = 0; r < size; r++) if (canPlace(r, c, board, size, regions, p)) cands.push(V(r, c));
            if (cands.length === 1) {
                return { found: true, cell: cands[0], unit_type: 'col', unit_index: c, unit_cells: colCells(c, size) };
            }
        }
        for (reg = 0; reg < size; reg++) {                            // HE:89-105 đơn vùng
            if (p.reg[reg]) continue;
            cands = [];
            unit = [];
            for (r = 0; r < size; r++) {
                for (c = 0; c < size; c++) {
                    if (regions[r][c] === reg) {
                        unit.push(V(r, c));
                        if (canPlace(r, c, board, size, regions, p)) cands.push(V(r, c));
                    }
                }
            }
            if (cands.length === 1) return { found: true, cell: cands[0], unit_type: 'region', unit_index: reg, unit_cells: unit };
        }
        return { found: false };
    }

    // HE:124-174 find_mark_hint: mèo đầu tiên (theo hàng) còn ô trống cùng hàng / cột / 8 ô quanh (+ vùng nếu gộp màu)
    function findMarkHint(board, size, regions, includeRegion) {
        for (var r = 0; r < size; r++) {
            for (var c = 0; c < size; c++) {
                if (board[r][c] !== CAT) continue;
                var toMark = [], i, j, pos;
                for (j = 0; j < size; j++) if (j !== c && board[r][j] === EMPTY) toMark.push(V(r, j));
                for (i = 0; i < size; i++) if (i !== r && board[i][c] === EMPTY) toMark.push(V(i, c));
                for (var dr = -1; dr <= 1; dr++) {
                    for (var dc = -1; dc <= 1; dc++) {
                        if (dr === 0 && dc === 0) continue;
                        var nr = r + dr, nc = c + dc;
                        if (nr >= 0 && nr < size && nc >= 0 && nc < size && board[nr][nc] === EMPTY) {
                            pos = V(nr, nc);
                            if (!hasCell(toMark, pos)) toMark.push(pos);
                        }
                    }
                }
                if (includeRegion) {                                  // HE:154-161 (hint_func 1/3, không phải control)
                    var reg = regions[r][c];
                    for (i = 0; i < size; i++) {
                        for (j = 0; j < size; j++) {
                            if (regions[i][j] === reg && board[i][j] === EMPTY) {
                                pos = V(i, j);
                                if (!hasCell(toMark, pos)) toMark.push(pos);
                            }
                        }
                    }
                }
                if (toMark.length > 0) {
                    var hint = { found: true, strategy: 'R1_mark', cell: toMark[0], cat_cell: V(r, c), unit_cells: toMark };
                    if (includeRegion) hint.description = MDData.tr('HINT_R1_MARK_COMBINE');   // HE:169-172
                    return hint;
                }
            }
        }
        return { found: false };
    }

    // HE:472-473
    function reverseStrategyName(k) { return k < 4 ? 'R3b' : 'R4b'; }

    // HE:476-481
    function unitsWithoutPiece(piece, size) {
        var out = [];
        for (var i = 0; i < size; i++) if (!piece[i]) out.push(i);
        return out;
    }

    // HE:485-497 tổ hợp chập k theo thứ tự từ điển
    function genSubHelper(arr, k, start, cur, result) {
        if (cur.length === k) { result.push(cur.slice()); return; }
        for (var i = start; i < arr.length; i++) {
            cur.push(arr[i]);
            genSubHelper(arr, k, i + 1, cur, result);
            cur.pop();
        }
    }
    function genSubsets(arr, k) {
        var result = [];
        genSubHelper(arr, k, 0, [], result);
        return result;
    }

    // thêm v vào mảng nếu chưa có — Dictionary dùng như tập có thứ tự chèn của gốc
    function addKey(arr, v) { if (arr.indexOf(v) < 0) arr.push(v); }

    // HE:255-467 find_r3_r4_hint: k vùng gói gọn trong đúng k hàng (cột); R3 khi k <= 3, R4 khi k >= 4.
    // Mỗi k: thử hết tập con xuôi (hàng rồi cột từng tập) rồi mới tới dạng ngược R3b/R4b (chỉ khi enableReverse).
    function findR3R4Hint(board, size, regions, enableReverse) {
        var p = pieces(board, size, regions), r, c, i, k, s, a, x, reg;
        var unplaced = [], regRows = {}, regCols = {};
        for (reg = 0; reg < size; reg++) {                            // HE:268-283
            if (p.reg[reg]) continue;
            unplaced.push(reg);
            var rows = [], cols = [];
            for (r = 0; r < size; r++) {
                for (c = 0; c < size; c++) {
                    if (regions[r][c] === reg && canPlace(r, c, board, size, regions, p)) { addKey(rows, r); addKey(cols, c); }
                }
            }
            regRows[reg] = rows;
            regCols[reg] = cols;
        }
        var rowColors = [], colColors = [];
        if (enableReverse) {                                          // HE:288-298
            for (i = 0; i < size; i++) { rowColors.push([]); colColors.push([]); }
            for (r = 0; r < size; r++) {
                for (c = 0; c < size; c++) {
                    if (canPlace(r, c, board, size, regions, p)) { addKey(rowColors[r], regions[r][c]); addKey(colColors[c], regions[r][c]); }
                }
            }
        }
        function hlCells(subset) {                                    // HE:330-335 / :366-371
            var out = [];
            for (var t = 0; t < subset.length; t++) {
                for (var rr = 0; rr < size; rr++) {
                    for (var cc = 0; cc < size; cc++) {
                        if (regions[rr][cc] === subset[t] && canPlace(rr, cc, board, size, regions, p)) out.push(V(rr, cc));
                    }
                }
            }
            return out;
        }
        // dạng ngược (HE:383-465): kk hàng (cột) chưa có mèo chỉ chứa ứng viên của đúng kk màu → loại màu đó ở hàng
        // (cột) chưa có mèo khác. regions trả về đã sắp tăng (HE:416-417), locked_* = tổ hợp đúng thứ tự.
        function reverseFor(isRow, kk) {
            var piece = isRow ? p.row : p.col, colorsBy = isRow ? rowColors : colColors;
            var subs = genSubsets(unitsWithoutPiece(piece, size), kk), t, u, v, b;
            for (t = 0; t < subs.length; t++) {
                var us = subs[t], colorSet = [], ok = true;
                for (b = 0; b < us.length; b++) {
                    var cl = colorsBy[us[b]];
                    if (cl.length === 0 || cl.length > kk) { ok = false; break; }
                    for (v = 0; v < cl.length; v++) addKey(colorSet, cl[v]);
                }
                if (!ok || colorSet.length !== kk) continue;
                var newInfo = false;
                for (u = 0; u < size; u++) {
                    if (us.indexOf(u) >= 0 || piece[u]) continue;
                    for (v = 0; v < size; v++) {
                        var rr = isRow ? u : v, cc = isRow ? v : u;
                        if (colorSet.indexOf(regions[rr][cc]) >= 0 && board[rr][cc] === EMPTY) { newInfo = true; break; }
                    }
                    if (newInfo) break;
                }
                if (!newInfo) continue;
                var hl = [];
                for (b = 0; b < us.length; b++) {
                    for (v = 0; v < size; v++) {
                        var R = isRow ? us[b] : v, C = isRow ? v : us[b];
                        if (canPlace(R, C, board, size, regions, p)) hl.push(V(R, C));
                    }
                }
                var regsSorted = colorSet.slice().sort(function (m, n) { return m - n; });
                return {
                    found: true, strategy: reverseStrategyName(kk),
                    description: MDData.format(MDData.tr(isRow ? 'HINT_ROWS_EXCLUDE' : 'HINT_COLS_EXCLUDE'), [kk]),
                    regions: regsSorted, highlight_cells: hl,
                    locked_rows: isRow ? us.slice() : [], locked_cols: isRow ? [] : us.slice()
                };
            }
            return null;
        }
        var maxK = Math.min(unplaced.length - 1, 6);                  // HE:300
        for (k = 2; k <= maxK; k++) {
            var subsets = genSubsets(unplaced, k);
            for (s = 0; s < subsets.length; s++) {
                var subset = subsets[s], hasNew, valid;
                var allRows = [];                                     // HE:309-342 dạng hàng
                valid = true;
                for (a = 0; a < subset.length; a++) {
                    var rws = regRows[subset[a]];
                    if (rws.length > k) { valid = false; break; }
                    for (x = 0; x < rws.length; x++) addKey(allRows, rws[x]);
                }
                if (valid && allRows.length === k) {
                    hasNew = false;
                    for (x = 0; x < allRows.length; x++) {
                        var row = allRows[x];
                        if (p.row[row]) continue;
                        for (c = 0; c < size; c++) {
                            if (subset.indexOf(regions[row][c]) < 0 && board[row][c] === EMPTY) { hasNew = true; break; }
                        }
                        if (hasNew) break;
                    }
                    if (hasNew) {
                        return {
                            found: true, strategy: k <= 3 ? 'R3' : 'R4',
                            description: MDData.fmt(MDData.tr('HINT_R3_ROW'), [k, k, k]),
                            regions: subset, highlight_cells: hlCells(subset),
                            locked_rows: allRows, locked_cols: []      // thứ tự chèn (all_rows.keys()), KHÔNG sắp
                        };
                    }
                }
                var allCols = [];                                     // HE:345-378 dạng cột
                valid = true;
                for (a = 0; a < subset.length; a++) {
                    var cls = regCols[subset[a]];
                    if (cls.length > k) { valid = false; break; }
                    for (x = 0; x < cls.length; x++) addKey(allCols, cls[x]);
                }
                if (valid && allCols.length === k) {
                    hasNew = false;
                    for (x = 0; x < allCols.length; x++) {
                        var col = allCols[x];
                        if (p.col[col]) continue;
                        for (r = 0; r < size; r++) {
                            if (subset.indexOf(regions[r][col]) < 0 && board[r][col] === EMPTY) { hasNew = true; break; }
                        }
                        if (hasNew) break;
                    }
                    if (hasNew) {
                        return {
                            found: true, strategy: k <= 3 ? 'R3' : 'R4',
                            description: MDData.fmt(MDData.tr('HINT_R3_COL'), [k, k, k]),
                            regions: subset, highlight_cells: hlCells(subset),
                            locked_rows: [], locked_cols: allCols
                        };
                    }
                }
            }
            if (!enableReverse) continue;                             // HE:380-381 (control dừng ở đây)
            var rev = reverseFor(true, k);                            // HE:383-423
            if (rev) return rev;
            rev = reverseFor(false, k);                               // HE:425-465
            if (rev) return rev;
        }
        return { found: false };
    }

    // HE:503-602 find_r2_hint (pointing / claiming). description là chữ Trung cứng của máy — view luôn thay (BGP:7766-7777)
    function findR2Hint(board, size, regions) {
        var p = pieces(board, size, regions), r, c, reg, i, cands, hasNew;
        var regCands = [];
        for (reg = 0; reg < size; reg++) {                            // HE:513-522
            cands = [];
            if (!p.reg[reg]) {
                for (r = 0; r < size; r++) {
                    for (c = 0; c < size; c++) {
                        if (regions[r][c] === reg && board[r][c] === EMPTY && canPlace(r, c, board, size, regions, p)) cands.push(V(r, c));
                    }
                }
            }
            regCands.push(cands);
        }
        for (reg = 0; reg < size; reg++) {                            // HE:525-540 r2a_row
            if (p.reg[reg]) continue;
            cands = regCands[reg];
            if (cands.length <= 1) continue;
            var oneRow = true;
            for (i = 1; i < cands.length; i++) if (cands[i].x !== cands[0].x) { oneRow = false; break; }
            if (oneRow) {
                var row = cands[0].x;
                hasNew = false;
                for (c = 0; c < size; c++) {
                    if (regions[row][c] !== reg && board[row][c] === EMPTY && !p.row[row]) { hasNew = true; break; }
                }
                if (hasNew) {
                    return {
                        found: true, strategy: 'R2', mode: 'r2a_row',
                        description: MDData.fmt('该色候选都在第%d行，可排除该行其他颜色的格子', [row + 1]),
                        region: reg, row: row, col: -1, highlight_cells: cands
                    };
                }
            }
        }
        for (reg = 0; reg < size; reg++) {                            // HE:543-558 r2a_col
            if (p.reg[reg]) continue;
            cands = regCands[reg];
            if (cands.length <= 1) continue;
            var oneCol = true;
            for (i = 1; i < cands.length; i++) if (cands[i].y !== cands[0].y) { oneCol = false; break; }
            if (oneCol) {
                var col = cands[0].y;
                hasNew = false;
                for (r = 0; r < size; r++) {
                    if (regions[r][col] !== reg && board[r][col] === EMPTY && !p.col[col]) { hasNew = true; break; }
                }
                if (hasNew) {
                    return {
                        found: true, strategy: 'R2', mode: 'r2a_col',
                        description: MDData.fmt('该色候选都在第%d列，可排除该列其他颜色的格子', [col + 1]),
                        region: reg, row: -1, col: col, highlight_cells: cands
                    };
                }
            }
        }
        for (r = 0; r < size; r++) {                                  // HE:561-579 r2b_row
            if (p.row[r]) continue;
            var rowCands = [];
            for (c = 0; c < size; c++) if (board[r][c] === EMPTY && canPlace(r, c, board, size, regions, p)) rowCands.push(V(r, c));
            if (rowCands.length <= 1) continue;
            var rowReg = regions[rowCands[0].x][rowCands[0].y], rowOne = true;
            for (i = 1; i < rowCands.length; i++) if (regions[rowCands[i].x][rowCands[i].y] !== rowReg) { rowOne = false; break; }
            if (rowOne) {
                hasNew = false;
                for (i = 0; i < regCands[rowReg].length; i++) if (regCands[rowReg][i].x !== r) { hasNew = true; break; }
                if (hasNew) {
                    return {
                        found: true, strategy: 'R2', mode: 'r2b_row',
                        description: MDData.fmt('第%d行候选均属同一颜色，可排除该颜色其他行的格子', [r + 1]),
                        region: rowReg, row: r, col: -1, highlight_cells: rowCands
                    };
                }
            }
        }
        for (c = 0; c < size; c++) {                                  // HE:582-600 r2b_col
            if (p.col[c]) continue;
            var colCands = [];
            for (r = 0; r < size; r++) if (board[r][c] === EMPTY && canPlace(r, c, board, size, regions, p)) colCands.push(V(r, c));
            if (colCands.length <= 1) continue;
            var colReg = regions[colCands[0].x][colCands[0].y], colOne = true;
            for (i = 1; i < colCands.length; i++) if (regions[colCands[i].x][colCands[i].y] !== colReg) { colOne = false; break; }
            if (colOne) {
                hasNew = false;
                for (i = 0; i < regCands[colReg].length; i++) if (regCands[colReg][i].y !== c) { hasNew = true; break; }
                if (hasNew) {
                    return {
                        found: true, strategy: 'R2', mode: 'r2b_col',
                        description: MDData.fmt('第%d列候选均属同一颜色，可排除该颜色其他列的格子', [c + 1]),
                        region: colReg, row: -1, col: c, highlight_cells: colCands
                    };
                }
            }
        }
        return { found: false };
    }

    // HE:871-887 _chain_build_state: đặt mọi mèo trên bàn rồi gạch mọi ô MARK
    function chainBuildState(board, size, regions) {
        var st = { cands: [], placed: [], col_placed: [], reg_placed: [] }, r, c, row;
        for (r = 0; r < size; r++) {
            row = [];
            for (c = 0; c < size; c++) row.push(true);
            st.cands.push(row);
            st.placed.push(-1);
            st.col_placed.push(false);
            st.reg_placed.push(false);
        }
        for (r = 0; r < size; r++) for (c = 0; c < size; c++) if (board[r][c] === CAT) chainPlace(r, c, size, regions, st);
        for (r = 0; r < size; r++) for (c = 0; c < size; c++) if (board[r][c] === MARK) st.cands[r][c] = false;
        return st;
    }

    // HE:889-905 _chain_place: đặt mèo nháp, xoá ứng viên cùng hàng / cột / 8 ô quanh / vùng (ô đặt vẫn true)
    function chainPlace(r, c, size, regions, st) {
        var cands = st.cands, x, y, rid = regions[r][c];
        st.placed[r] = c;
        st.col_placed[c] = true;
        st.reg_placed[rid] = true;
        for (y = 0; y < size; y++) if (y !== c) cands[r][y] = false;
        for (x = 0; x < size; x++) if (x !== r) cands[x][c] = false;
        for (var dr = -1; dr <= 1; dr++) {
            for (var dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) continue;
                var nr = r + dr, nc = c + dc;
                if (nr >= 0 && nr < size && nc >= 0 && nc < size) cands[nr][nc] = false;
            }
        }
        for (x = 0; x < size; x++) for (y = 0; y < size; y++) if (regions[x][y] === rid && !(x === r && y === c)) cands[x][y] = false;
    }

    function cloneState(b) {
        var cands = [];
        for (var i = 0; i < b.cands.length; i++) cands.push(b.cands[i].slice());
        return { cands: cands, placed: b.placed.slice(), col_placed: b.col_placed.slice(), reg_placed: b.reg_placed.slice() };
    }

    // Gộp HE:908-979 _chain_try_contradiction (trả extra hoặc -1) và HE:794-869 _chain_try_contradiction_detail (cùng
    // vòng, thêm steps + đơn vị mâu thuẫn): trả {depth, steps, contra_type, contra_index} hoặc null; depth == steps.length.
    function chainRun(r0, c0, size, regions, base) {
        var st = cloneState(base), cands = st.cands, steps = [], r, c, reg, cnt, fr, fc, progress;
        chainPlace(r0, c0, size, regions, st);
        for (;;) {
            for (r = 0; r < size; r++) {                              // mâu thuẫn: hàng → cột → vùng không còn ứng viên
                if (st.placed[r] !== -1) continue;
                cnt = 0;
                for (c = 0; c < size; c++) if (cands[r][c]) cnt++;
                if (cnt === 0) return { depth: steps.length, steps: steps, contra_type: 'row', contra_index: r };
            }
            for (c = 0; c < size; c++) {
                if (st.col_placed[c]) continue;
                cnt = 0;
                for (r = 0; r < size; r++) if (cands[r][c]) cnt++;
                if (cnt === 0) return { depth: steps.length, steps: steps, contra_type: 'col', contra_index: c };
            }
            for (reg = 0; reg < size; reg++) {
                if (st.reg_placed[reg]) continue;
                cnt = 0;
                for (r = 0; r < size; r++) for (c = 0; c < size; c++) if (regions[r][c] === reg && cands[r][c]) cnt++;
                if (cnt === 0) return { depth: steps.length, steps: steps, contra_type: 'region', contra_index: reg };
            }
            progress = false;                                         // mỗi vòng đặt đúng MỘT ô ép: hàng → cột → vùng
            for (r = 0; r < size; r++) {
                if (st.placed[r] !== -1) continue;
                fc = -1;
                cnt = 0;
                for (c = 0; c < size; c++) if (cands[r][c]) { cnt++; fc = c; }
                if (cnt === 1) { chainPlace(r, fc, size, regions, st); steps.push(V(r, fc)); progress = true; break; }
            }
            if (progress) continue;
            for (c = 0; c < size; c++) {
                if (st.col_placed[c]) continue;
                fr = -1;
                cnt = 0;
                for (r = 0; r < size; r++) if (cands[r][c]) { cnt++; fr = r; }
                if (cnt === 1) { chainPlace(fr, c, size, regions, st); steps.push(V(fr, c)); progress = true; break; }
            }
            if (progress) continue;
            for (reg = 0; reg < size; reg++) {
                if (st.reg_placed[reg]) continue;
                fr = -1;
                fc = -1;
                cnt = 0;
                for (r = 0; r < size; r++) for (c = 0; c < size; c++) if (regions[r][c] === reg && cands[r][c]) { cnt++; fr = r; fc = c; }
                if (cnt === 1) { chainPlace(fr, fc, size, regions, st); steps.push(V(fr, fc)); progress = true; break; }
            }
            if (!progress) return null;                               // HE:979 không mâu thuẫn
        }
    }

    // HE:766-791 find_chain_hint: thử MỌI ô ứng viên (không thoát sớm), lấy độ sâu nhỏ nhất, hoà thì ô đầu theo hàng
    function findChainHint(board, size, regions) {
        var base = chainBuildState(board, size, regions), bestDepth = 999999, bestR = -1, bestC = -1, best = null;
        for (var r = 0; r < size; r++) {
            if (base.placed[r] !== -1) continue;
            for (var c = 0; c < size; c++) {
                if (!base.cands[r][c]) continue;
                var res = chainRun(r, c, size, regions, base);
                if (res && res.depth < bestDepth) { bestDepth = res.depth; bestR = r; bestC = c; best = res; }
            }
        }
        if (bestR >= 0) {
            return {
                found: true, strategy: bestDepth <= K.CHAIN_R4_MAX_DEPTH ? 'R4_chain' : 'R5_chain',
                description: bestDepth === 0 ? MDData.tr('HINT_CHAIN_DIRECT') : MDData.fmt(MDData.tr('HINT_CHAIN_STEPS'), [bestDepth]),
                cell: V(bestR, bestC), unit_cells: [V(bestR, bestC)],
                chain: best                                           // = _chain_try_contradiction_detail(best) (tất định)
            };
        }
        return { found: false };
    }

    // HE:1211-1234 _apply_r2_marks
    function applyR2Marks(work, hint, size, regions) {
        var mode = get(hint, 'mode', ''), reg = get(hint, 'region', -1), row = get(hint, 'row', -1), col = get(hint, 'col', -1);
        var r, c;
        if (mode === 'r2a_row') {
            for (c = 0; c < size; c++) if (regions[row][c] !== reg && work[row][c] === EMPTY) work[row][c] = MARK;
        } else if (mode === 'r2a_col') {
            for (r = 0; r < size; r++) if (regions[r][col] !== reg && work[r][col] === EMPTY) work[r][col] = MARK;
        } else if (mode === 'r2b_row') {
            for (r = 0; r < size; r++) for (c = 0; c < size; c++) if (regions[r][c] === reg && r !== row && work[r][c] === EMPTY) work[r][c] = MARK;
        } else if (mode === 'r2b_col') {
            for (r = 0; r < size; r++) for (c = 0; c < size; c++) if (regions[r][c] === reg && c !== col && work[r][c] === EMPTY) work[r][c] = MARK;
        }
    }

    // HE:1237-1258 _apply_r3_marks (từ chối R3b/R4b: cùng tên khoá nhưng nghĩa ngược, HE:1239-1241)
    function applyR3Marks(work, hint, size, regions) {
        var strategy = String(get(hint, 'strategy', ''));
        if (strategy.charAt(strategy.length - 1) === 'b') return;
        var regs = get(hint, 'regions', []), lr = get(hint, 'locked_rows', []), lc = get(hint, 'locked_cols', []), i, r, c;
        for (i = 0; i < lr.length; i++) {
            r = lr[i];
            for (c = 0; c < size; c++) if (regs.indexOf(regions[r][c]) < 0 && work[r][c] === EMPTY) work[r][c] = MARK;
        }
        for (i = 0; i < lc.length; i++) {
            c = lc[i];
            for (r = 0; r < size; r++) if (regs.indexOf(regions[r][c]) < 0 && work[r][c] === EMPTY) work[r][c] = MARK;
        }
    }

    // vòng giải chung của compute_cell_ranks / compute_r4_plus_cells: R1_mark → R1 → R2 → R3 (không R4, không chuỗi)
    function markUnit(work, hint) {
        var cells = get(hint, 'unit_cells', []);
        for (var i = 0; i < cells.length; i++) if (work[cells[i].x][cells[i].y] === EMPTY) work[cells[i].x][cells[i].y] = MARK;
    }

    // HE:990-1037 compute_cell_ranks → Dictionary{Vector2i: rank} theo thứ tự chèn = mảng [{x, y, rank}] (mỗi phần tử
    // vừa là ô vừa mang rank). pre_cat_decider.gd:87-94 gọi trên bàn trống; rankOf() = ranks.get(pos, d).
    function computeCellRanks(board, size, regions, solution, fallback) {
        if (fallback === undefined || fallback === null) fallback = 4;
        var work = [], ranks = [], idx = {}, r, c, h, cur = 1;
        for (r = 0; r < size; r++) { work.push([]); for (c = 0; c < size; c++) work[r].push(board[r][c]); }
        function put(rr, cc, v) {
            var key = rr + '_' + cc;
            if (idx[key] === undefined) { idx[key] = ranks.length; ranks.push({ x: rr, y: cc, rank: v }); } else ranks[idx[key]].rank = v;
        }
        for (r = 0; r < size; r++) for (c = 0; c < size; c++) if (work[r][c] === CAT && solution[r][c]) put(r, c, 1);
        for (;;) {
            h = findMarkHint(work, size, regions, false);
            if (h.found) { markUnit(work, h); continue; }
            h = findR1Hint(work, size, regions);
            if (h.found) {
                work[h.cell.x][h.cell.y] = CAT;
                if (solution[h.cell.x][h.cell.y]) put(h.cell.x, h.cell.y, cur);
                cur = 1;
                continue;
            }
            h = findR2Hint(work, size, regions);
            if (h.found) { applyR2Marks(work, h, size, regions); cur = Math.max(cur, 2); continue; }
            h = findR3R4Hint(work, size, regions, false);
            if (h.found && get(h, 'strategy', '') === 'R3') { applyR3Marks(work, h, size, regions); cur = Math.max(cur, 3); continue; }
            break;
        }
        for (r = 0; r < size; r++) for (c = 0; c < size; c++) if (solution[r][c] && idx[r + '_' + c] === undefined) put(r, c, fallback);
        return ranks;
    }

    // ranks.get(pos, d) trên kết quả computeCellRanks
    function rankOf(ranks, cell, d) {
        for (var i = 0; i < ranks.length; i++) if (ranks[i].x === cell.x && ranks[i].y === cell.y) return ranks[i].rank;
        return d;
    }

    // HE:1106-1154 replay_hint_steps (gốc không gọi lúc chạy; dùng làm đối chứng): 'M' '1' '2' '3' '4' '4c' '5c' 'X'
    function replayHintSteps(size, regions, solution, includeRegion, maxSteps) {
        var work = [], steps = [], cats = 0, r, c, h;
        for (r = 0; r < size; r++) { work.push([]); for (c = 0; c < size; c++) work[r].push(EMPTY); }
        var guard = maxSteps > 0 ? maxSteps : size * size * 20;
        for (var i = 0; i < guard; i++) {
            h = findMarkHint(work, size, regions, !!includeRegion);
            if (h.found) { markUnit(work, h); steps.push('M'); continue; }
            h = findR1Hint(work, size, regions);
            if (h.found) {
                work[h.cell.x][h.cell.y] = CAT;
                steps.push('1');
                cats++;
                if (cats >= size) return steps;
                continue;
            }
            h = findR2Hint(work, size, regions);
            if (h.found) { applyR2Marks(work, h, size, regions); steps.push('2'); continue; }
            h = findR3R4Hint(work, size, regions, false);
            if (h.found) { applyR3Marks(work, h, size, regions); steps.push(String(get(h, 'strategy', '')) === 'R3' ? '3' : '4'); continue; }
            h = findChainHint(work, size, regions);
            if (h.found) {
                if (work[h.cell.x][h.cell.y] === EMPTY) work[h.cell.x][h.cell.y] = MARK;
                steps.push(String(get(h, 'strategy', '')) === 'R4_chain' ? '4c' : '5c');
                continue;
            }
            steps.push('X');
            return steps;
        }
        return steps;
    }

    // HE:1165-1208 compute_r4_plus_cells → Dictionary{Vector2i: true} = mảng ô theo thứ tự hàng (tra bằng hasCell).
    // BGP:3347-3359 làm mới sau MỖI lần một ô thành CAT (call_deferred), kèn BLOW_TRUMPET tra ở :3413-3418.
    function computeR4PlusCells(board, size, regions, solution) {
        var work = [], out = [], r, c, h;
        for (r = 0; r < size; r++) { work.push([]); for (c = 0; c < size; c++) work[r].push(board[r][c]); }
        for (;;) {
            h = findMarkHint(work, size, regions, false);
            if (h.found) { markUnit(work, h); continue; }
            h = findR1Hint(work, size, regions);
            if (h.found) { work[h.cell.x][h.cell.y] = CAT; continue; }
            h = findR2Hint(work, size, regions);
            if (h.found) { applyR2Marks(work, h, size, regions); continue; }
            h = findR3R4Hint(work, size, regions, false);
            if (h.found && get(h, 'strategy', '') === 'R3') { applyR3Marks(work, h, size, regions); continue; }
            break;
        }
        for (r = 0; r < size; r++) for (c = 0; c < size; c++) if (solution[r][c] && work[r][c] !== CAT) out.push(V(r, c));
        return out;
    }

    // ---------------------------------------------------------------- tên màu trong chữ gợi ý (region_color = 2)

    // board_view.gd:311-315 bảng 12 màu region_color = 2 (chỉ số = color_map[vùng] % 12)
    var PALETTE = ['#CDA400', '#D36F8F', '#8979DA', '#F89BE5', '#FA9D5C', '#FBD983', '#5076A5', '#A5C6E7', '#38A9C0',
        '#2A8C53', '#8BD57D', '#A86D4A'];

    // BGP:7675-7721 bảng `known` (màu, khoá tên); v13 / v14 (:7730-7747) không thuộc control
    var KNOWN = [
        'CBCB24', 'COLOR_OLIVE_YELLOW', 'E45F8A', 'COLOR_ROSE', '8D7AEB', 'COLOR_PURPLE', 'F4A2E4', 'COLOR_MAGENTA',
        'FF8E3D', 'COLOR_ORANGE', 'F4D27B', 'COLOR_YELLOW', '4B7FC0', 'COLOR_DARK_BLUE', 'A2C7ED', 'COLOR_LIGHT_BLUE',
        '0AAECF', 'COLOR_SKY_BLUE', '0DA875', 'COLOR_DARK_GREEN', '88CE7A', 'COLOR_GREEN', 'AA7146', 'COLOR_BROWN',
        'CDA400', 'COLOR_OLIVE_YELLOW', 'D36F8F', 'COLOR_ROSE', '8979DA', 'COLOR_PURPLE', '38A9C0', 'COLOR_SKY_BLUE',
        '2A8C53', 'COLOR_DARK_GREEN', 'A86D4A', 'COLOR_BROWN',
        'ac7147', 'COLOR_BROWN', 'f19e80', 'COLOR_SALMON', 'c36a8a', 'COLOR_ROSE', 'afb4d2', 'COLOR_LAVENDER',
        'c58ced', 'COLOR_PURPLE', 'a4d987', 'COLOR_GREEN', '6584b3', 'COLOR_DARK_BLUE', 'e4bc4a', 'COLOR_YELLOW',
        'fea3e9', 'COLOR_PINK', '4bb5b1', 'COLOR_TEAL', 'de7e34', 'COLOR_ORANGE', '89c4e6', 'COLOR_SKY_BLUE',
        'c9a779', 'COLOR_TAN', 'ca6666', 'COLOR_RED', '686dbf', 'COLOR_INDIGO', '9684ec', 'COLOR_VIOLET',
        'ca7849', 'COLOR_ORANGE', '4aba34', 'COLOR_GREEN', '9de1e3', 'COLOR_AQUA', '4cabdb', 'COLOR_DARK_BLUE',
        'dc5599', 'COLOR_PINK', 'f4a4e7', 'COLOR_LILAC', '7ee388', 'COLOR_LIME', 'dbbc48', 'COLOR_GOLD',
        'b67c54', 'COLOR_BROWN', 'ffaf92', 'COLOR_PEACH', '37b95e', 'COLOR_GREEN', '89c4e4', 'COLOR_SKY_BLUE',
        'a673d8', 'COLOR_PURPLE', 'a4da86', 'COLOR_LIME', '6767c3', 'COLOR_INDIGO', 'e3bd4d', 'COLOR_GOLD',
        'fbafea', 'COLOR_PINK', '45b7b3', 'COLOR_TEAL', 'dd8240', 'COLOR_ORANGE', 'e4699c', 'COLOR_ROSE',
        'd3d551', 'COLOR_OLIVE_YELLOW', 'd86c90', 'COLOR_ROSE', '767ae4', 'COLOR_PURPLE', 'e57ee0', 'COLOR_MAGENTA',
        'e76f58', 'COLOR_ORANGE', 'dccf95', 'COLOR_YELLOW', '7284b3', 'COLOR_DARK_BLUE', 'c0d1dc', 'COLOR_LIGHT_BLUE',
        '399295', 'COLOR_TEAL', '459a5e', 'COLOR_DARK_GREEN', '99dbb1', 'COLOR_GREEN', 'a67b63', 'COLOR_BROWN',
        'dc9e7c', 'COLOR_TAN', '9d9041', 'COLOR_OLIVE_YELLOW', '97cf7e', 'COLOR_GREEN', '618f74', 'COLOR_DARK_GREEN',
        '60d8d3', 'COLOR_TEAL', '76a9cc', 'COLOR_SKY_BLUE', '6881d0', 'COLOR_DARK_BLUE', 'aa68e5', 'COLOR_PURPLE',
        'd899e4', 'COLOR_VIOLET', 'e55ca6', 'COLOR_MAGENTA', 'bb7e93', 'COLOR_ROSE', 'dc5b6a', 'COLOR_RED'
    ];

    // Color của Godot giữ float 32 bit: Color("#rrggbb") = v / 255.0f, darkened = r * (1.0f - amount) (color.h:119-125)
    var f32 = (function () {
        if (typeof Math.fround === 'function') return Math.fround;
        if (typeof Float32Array !== 'undefined') {
            var a = new Float32Array(1);
            return function (x) { a[0] = x; return a[0]; };
        }
        return function (x) { return x; };
    })();

    function parseColor(hex) {                                        // color.cpp:331-358 Color::html (#rrggbb)
        var s = String(hex), o = s.charAt(0) === '#' ? 1 : 0;
        return [f32(parseInt(s.substr(o, 2), 16) / 255), f32(parseInt(s.substr(o + 2, 2), 16) / 255),
            f32(parseInt(s.substr(o + 4, 2), 16) / 255)];
    }

    // màu vùng đang hiện: board_view.gd:1588-1598 get_region_color(region_idx)
    function regionColor(g, opts) {
        opts = opts || {};
        if (opts.palette && opts.palette[g] !== undefined && opts.palette[g] !== null) return opts.palette[g];
        var cm = opts.colorMap || [], n = PALETTE.length;
        var ci = g < cm.length ? cm[g] % n : g % n;
        return ci < n ? PALETTE[ci] : '#FFFFFF';                      // Color.WHITE
    }

    // BGP:7674-7759 _nearest_color_name: khoảng cách RGB bình phương, cực tiểu chặt đầu tiên
    function nearestColorName(rgb) {
        var bestName = MDData.tr('HINT_SOME_COLOR'), bestDist = Infinity;
        for (var i = 0; i < KNOWN.length; i += 2) {
            var k = parseColor(KNOWN[i]);
            var dr = rgb[0] - k[0], dg = rgb[1] - k[1], db = rgb[2] - k[2];
            var d = dr * dr + dg * dg + db * db;
            if (d < bestDist) { bestDist = d; bestName = MDData.tr(KNOWN[i + 1]); }
        }
        return bestName;
    }

    function hex2(n) { var s = n.toString(16); return s.length < 2 ? '0' + s : s; }

    // BGP:7653-7669 _color_name_bbcode (nhánh region_color != 0): "[color=#rrggbb]Tên[/color]",
    // hex = màu vùng darkened(0.28) rồi int(x * 255). tutorial_page.gd:1870-1892 dùng đúng công thức này.
    function colorBB(regionIdx, opts) {
        var rgb = parseColor(regionColor(regionIdx, opts)), k = f32(1 - f32(0.28)), hex = '#', i;
        for (i = 0; i < 3; i++) hex += hex2(Math.floor(f32(rgb[i] * k) * 255));
        return MDData.fmt('[color=%s]%s[/color]', [hex, nearestColorName(rgb)]);
    }

    // ---------------------------------------------------------------- luồng nút Hint (BGP)

    function strategyOf(hint, d) { return get(hint, 'strategy', d); }

    // BGP:7762-7796 _enrich_hint_description
    function enrich(hint, opts) {
        var strategy = strategyOf(hint, ''), reg = get(hint, 'region', -1), bb;
        if (strategy === 'R2') {
            var mode = get(hint, 'mode', '');
            bb = reg >= 0 ? colorBB(reg, opts) : MDData.tr('HINT_SOME_COLOR');
            if (mode === 'r2a_row') hint.description = MDData.fmt(MDData.tr('HINT_R2A_ROW'), [bb, get(hint, 'row', 0) + 1]);
            else if (mode === 'r2a_col') hint.description = MDData.fmt(MDData.tr('HINT_R2A_COL'), [bb, get(hint, 'col', 0) + 1]);
            else if (mode === 'r2b_row') hint.description = MDData.fmt(MDData.tr('HINT_R2B_ROW'), [get(hint, 'row', 0) + 1, bb]);
            else if (mode === 'r2b_col') hint.description = MDData.fmt(MDData.tr('HINT_R2B_COL'), [get(hint, 'col', 0) + 1, bb]);
        } else if (strategy === 'R1_mark') {
            if (String(get(hint, 'description', '')) === '') hint.description = MDData.tr('HINT_R1_MARK');
        } else if (strategy === 'R1' || strategy === '') {
            var unitType = get(hint, 'unit_type', ''), unitIdx = get(hint, 'unit_index', 0);
            if (unitType === 'full_line') hint.description = MDData.fmt(MDData.tr('HINT_FULL_LINE'), [colorBB(unitIdx, opts)]);
            else if (unitType === 'region') hint.description = MDData.fmt(MDData.tr('HINT_REGION_ONLY'), [colorBB(unitIdx, opts)]);
        } else if (strategy === 'R4_chain' || strategy === 'R5_chain') {
            var chain = get(hint, 'chain', {});
            if (isEmptyDict(chain)) return;
            if (get(chain, 'steps', []).length > 0) hint.description = MDData.tr('HINT_CHAIN_DESC');   // HINT_CHAIN_STEPS không bao giờ hiện
        }
    }

    // tên đơn vị mâu thuẫn: BGP:8066-8072 (= :7847-7851)
    function contraName(type, idx, opts) {
        if (type === 'row') return MDData.fmt(MDData.tr('HINT_ROW'), [idx + 1]);
        if (type === 'col') return MDData.fmt(MDData.tr('HINT_COL'), [idx + 1]);
        if (type === 'region') return MDData.fmt(MDData.tr('HINT_REGION_UNIT'), [colorBB(idx, opts)]);
        return MDData.tr('HINT_SOME_UNIT');
    }

    // ô trống THÔ (EMPTY / nháp) của đơn vị mâu thuẫn: BGP:8038-8054 (= :7861-7876)
    function contraCells(raw, size, regions, type, idx) {
        var out = [], r, c;
        if (type === 'row') {
            for (c = 0; c < size; c++) if (isBlank(raw[idx][c])) out.push(V(idx, c));
        } else if (type === 'col') {
            for (r = 0; r < size; r++) if (isBlank(raw[r][idx])) out.push(V(r, idx));
        } else if (type === 'region') {
            for (r = 0; r < size; r++) for (c = 0; c < size; c++) if (regions[r][c] === idx && isBlank(raw[r][c])) out.push(V(r, c));
        }
        return out;
    }

    // ô sẽ bị gạch của R2 / R3 / R3b trên bàn thô (cùng luật cho xem trước BGP:4186-4232, 4308-4334 và Apply :4337-4385,
    // :8101-8131). w = bàn làm việc (Apply ghi dần nên ô đã gạch không bị tính lại).
    function r2MarkCells(w, hint, size, regions, write) {
        var out = [], reg = get(hint, 'region', -1), row = get(hint, 'row', -1), col = get(hint, 'col', -1), mode = get(hint, 'mode', '');
        var r, c;
        function take(rr, cc) { out.push(V(rr, cc)); if (write) w[rr][cc] = MARK; }
        if (mode === 'r2a_row') {
            for (c = 0; c < size; c++) if (regions[row][c] !== reg && isBlank(w[row][c])) take(row, c);
        } else if (mode === 'r2a_col') {
            for (r = 0; r < size; r++) if (regions[r][col] !== reg && isBlank(w[r][col])) take(r, col);
        } else if (mode === 'r2b_row') {
            for (r = 0; r < size; r++) for (c = 0; c < size; c++) if (regions[r][c] === reg && r !== row && isBlank(w[r][c])) take(r, c);
        } else if (mode === 'r2b_col') {
            for (r = 0; r < size; r++) for (c = 0; c < size; c++) if (regions[r][c] === reg && c !== col && isBlank(w[r][c])) take(r, c);
        }
        return out;
    }
    function r3MarkCells(w, hint, size, regions, write) {
        var out = [], regs = get(hint, 'regions', []), lr = get(hint, 'locked_rows', []), lc = get(hint, 'locked_cols', []);
        var i, r, c;
        for (i = 0; i < lr.length; i++) {
            r = lr[i];
            for (c = 0; c < size; c++) {
                if (regs.indexOf(regions[r][c]) >= 0) continue;
                if (isBlank(w[r][c])) { out.push(V(r, c)); if (write) w[r][c] = MARK; }
            }
        }
        for (i = 0; i < lc.length; i++) {
            c = lc[i];
            for (r = 0; r < size; r++) {
                if (regs.indexOf(regions[r][c]) >= 0) continue;
                if (isBlank(w[r][c])) { out.push(V(r, c)); if (write) w[r][c] = MARK; }
            }
        }
        return out;
    }
    function r3bMarkCells(w, hint, size, regions, write) {
        var out = [], regs = get(hint, 'regions', []), lr = get(hint, 'locked_rows', []), lc = get(hint, 'locked_cols', []);
        for (var r = 0; r < size; r++) {
            for (var c = 0; c < size; c++) {
                if (regs.indexOf(regions[r][c]) < 0) continue;
                if (lr.length > 0 && lr.indexOf(r) >= 0) continue;
                if (lc.length > 0 && lc.indexOf(c) >= 0) continue;
                if (isBlank(w[r][c])) { out.push(V(r, c)); if (write) w[r][c] = MARK; }
            }
        }
        return out;
    }

    // BGP:8135-8192 _on_hint_applied (không tác dụng phụ): ô nào thành MARK / EMPTY / CAT + thời gian khoá nút
    function applyPlan(hint, rawBoard, size, regions) {
        var strategy = strategyOf(hint, 'R1'), w = copyBoard(rawBoard), plan = { mark: [], empty: [], cat: null, cooldown: K.COOLDOWN };
        var cell = get(hint, 'cell', V(-1, -1)), i;
        if (strategy === 'R1_mark') {                                 // :8139-8146
            var uc = get(hint, 'unit_cells', []);
            for (i = 0; i < uc.length; i++) if (isBlank(w[uc[i].x][uc[i].y])) { plan.mark.push(uc[i]); w[uc[i].x][uc[i].y] = MARK; }
        } else if (strategy === 'R3' || strategy === 'R4') {          // :8147-8148 → :4337-4358
            plan.mark = r3MarkCells(w, hint, size, regions, true);
        } else if (strategy === 'R3b' || strategy === 'R4b') {        // :8149-8150 → :4361-4385
            plan.mark = r3bMarkCells(w, hint, size, regions, true);
        } else if (strategy === 'R2') {                               // :8151-8152 → :8101-8131
            plan.mark = r2MarkCells(w, hint, size, regions, true);
        } else if (strategy === 'R4_chain' || strategy === 'R5_chain') {   // :8153-8159 gạch ô giả định
            if (cell.x >= 0) plan.mark.push(cell);
        } else if (cell.x >= 0) {                                     // :8160-8173 R1 / X sai
            if (get(hint, 'wrong_mark', false)) plan.empty.push(cell);
            else plan.cat = cell;                                     // board_view.gd:890-894 từ chối CAT ngoài lời giải
        }
        if ((strategy === 'R1' || strategy === '') && !get(hint, 'wrong_mark', false)) plan.cooldown = K.COOLDOWN_R1;   // :8180-8183
        return plan;
    }

    // HO:32-96 show_hint: nhãn chiến lược, chữ mô tả, nút Detail
    function overlayOf(hint) {
        var s = strategyOf(hint, ''), label, text, unitName;
        function desc(dflt) { return get(hint, 'description', MDData.tr(dflt)); }
        if (s === 'R1_mark') { label = 'R1'; text = desc('HINT_R1_MARK'); }
        else if (s === 'R2') { label = 'R2'; text = desc('HINT_REGION_CONSTRAINT'); }
        else if (s === 'R3') { label = 'R3'; text = desc('HINT_SET_LOCKING'); }
        else if (s === 'R4') { label = 'R4'; text = desc('HINT_LARGE_SET_LOCKING'); }
        else if (s === 'R3b') { label = 'R3b'; text = desc('HINT_SET_LOCKING'); }
        else if (s === 'R4b') { label = 'R4b'; text = desc('HINT_LARGE_SET_LOCKING'); }
        else if (s === 'R4_chain') { label = 'R4'; text = desc('HINT_CONTRADICTION'); }
        else if (s === 'R5_chain') { label = 'R5'; text = desc('HINT_CONTRADICTION'); }
        else {                                                        // HO:68-88 (R1 không khoá strategy, X sai '')
            label = 'R1';
            var unitType = get(hint, 'unit_type', ''), override = get(hint, 'description', '');
            if (override !== '') text = override;
            else if (unitType === 'full_line') text = MDData.tr('HINT_INTERSECTION');
            else {
                if (unitType === 'row') unitName = MDData.fmt(MDData.tr('HINT_ROW'), [get(hint, 'unit_index', 0) + 1]);
                else if (unitType === 'col') unitName = MDData.fmt(MDData.tr('HINT_COL'), [get(hint, 'unit_index', 0) + 1]);
                else if (unitType === 'region') unitName = MDData.tr('HINT_COLOR_REGION');
                else unitName = MDData.tr('HINT_UNIT_ROW_COL_REGION');
                text = MDData.fmt(MDData.tr('HINT_ONLY_ONE_CELL'), [unitName]);
            }
        }
        var chain = get(hint, 'chain', {});
        var detail = (s === 'R4_chain' || s === 'R5_chain') && !isEmptyDict(chain) && get(chain, 'steps', []).length > 0;
        return { label: label, text: text, detail: detail };
    }

    // BGP:4122-4258 _build_hint_highlights: danh sách ô tạm (lớp 11) theo thứ tự sinh
    function highlightsOf(hint, raw, size, regions) {
        var out = [], s = strategyOf(hint, ''), key = get(hint, 'cell', V(-1, -1)), i, cv, idx;
        var cells = get(hint, 'unit_cells', get(hint, 'highlight_cells', []));
        var highlightAll = s === 'R2' || s === 'R3' || s === 'R4' || s === 'R3b' || s === 'R4b';
        var isChain = s === 'R4_chain' || s === 'R5_chain';
        var isR1 = s === '' || s === 'R1' || s === 'R1_mark';
        function add(cell, kind, delay) { out.push({ cell: cell, kind: kind, delay: delay || 0 }); }
        if (!isR1) {                                                  // :4143-4150
            for (i = 0; i < cells.length; i++) {
                cv = cells[i];
                if (isChain && same(cv, key) && key.x >= 0) add(cv, 'prompt_cat');
                else if (highlightAll || (same(cv, key) && key.x >= 0)) add(cv, 'hint');
                else add(cv, 'copy');
            }
        }
        if (s === 'R1_mark') {                                        // :4153-4163
            var cat = get(hint, 'cat_cell', V(-1, -1));
            if (cat.x >= 0) add(cat, 'hint');
            for (i = 0; i < cells.length; i++) add(cells[i], 'x', i * K.STAGGER_R1_MARK);
        }
        if (s === '' || s === 'R1') {                                 // :4166-4183
            if (key.x >= 0) add(key, 'hint');
            idx = 0;
            for (i = 0; i < cells.length; i++) {
                cv = cells[i];
                if (same(cv, key)) continue;
                var st = raw[cv.x][cv.y];
                if (st === CAT) add(cv, 'hint');
                else if (isBlank(st)) { add(cv, 'x', idx * K.STAGGER_R1); idx++; }
            }
        }
        var marks, w = copyBoard(raw);
        if (s === 'R3' || s === 'R4') {                               // :4186-4205
            marks = r3MarkCells(w, hint, size, regions, false);
            for (i = 0; i < marks.length; i++) add(marks[i], 'x', i * K.STAGGER_R3);
        }
        if (s === 'R3b' || s === 'R4b') {                             // :4208-4232
            marks = r3bMarkCells(w, hint, size, regions, false);
            for (i = 0; i < marks.length; i++) add(marks[i], 'x', i * K.STAGGER_R3);
        }
        var contra = get(hint, 'contra_cells', []);                   // :4235-4242
        for (i = 0; i < contra.length; i++) add(contra[i], 'x', i * K.STAGGER_CONTRA);
        if (s === 'R2') {                                             // :4246-4257 sắp theo hàng rồi cột
            marks = r2MarkCells(w, hint, size, regions, false);
            marks.sort(function (a, b) { return a.x !== b.x ? a.x - b.x : a.y - b.y; });
            for (i = 0; i < marks.length; i++) add(marks[i], 'x', i * K.STAGGER_R2);
        }
        return out;
    }

    // BGP:7837-7920 nút Detail (chỉ khi chuỗi >= 1 bước)
    function detailOf(hint, raw, size, regions, opts, ui) {
        var chain = get(hint, 'chain', {}), type = get(chain, 'contra_type', ''), idx = get(chain, 'contra_index', 0);
        ui.detail_text = MDData.fmt(MDData.tr('HINT_CONTRA_UNIT'), [contraName(type, idx, opts)]);
        var contra = contraCells(raw, size, regions, type, idx), steps = [], i;
        var hypo = get(hint, 'cell', V(-1, -1)), list = get(chain, 'steps', []);
        if (hypo.x >= 0) steps.push({ cell: hypo, label: '?', color: K.DETAIL_COLORS.hypo, kind: 'prompt_cat' });
        for (i = 0; i < list.length; i++) steps.push({ cell: list[i], label: String(i + 1), color: K.DETAIL_COLORS.step, kind: 'prompt_cat' });
        for (i = 0; i < contra.length; i++) steps.push({ cell: contra[i], label: 'x', color: K.DETAIL_COLORS.contra, kind: 'x' });
        ui.detail_cells = [];
        for (i = 0; i < steps.length; i++) { steps[i].delay = i * K.DETAIL_STEP; ui.detail_cells.push(steps[i].cell); }
        ui.detail_steps = steps;
    }

    // BGP:7952-8097 _on_hint_btn_pressed
    function next(rawBoard, size, regions, solution, opts) {
        opts = opts || {};
        if (opts.entryAnimPlaying || opts.toolBtnsLocked || opts.hintCooldown || opts.mouseToolBusy) {
            return { found: false, status: 'blocked' };               // :7953-7954
        }
        // :7955-7957 dye_at_hint_use + track click + _reset_idle_hint() — việc của trang
        if (opts.draftMode) return { found: false, status: 'skip' };  // :7961-7962
        if (opts.isComplete || opts.wrongGuessPending) return { found: false, status: 'skip' };   // :7963-7964
        if (!opts.free && typeof opts.hintCount === 'number' && opts.hintCount <= 0) {
            return { found: false, status: 'reward' };                // :7966-7968 _request_reward_for_tool(HINT)
        }
        var hf = opts.hintFunc || 0, r, c, i;
        var colorExclude = hf === 1 || hf === 3, reverse = hf === 2 || hf === 3;   // hint_func_config.gd:29-39
        var board = fold(rawBoard);
        var hint = findMarkHint(board, size, regions, colorExclude); // :7976-7977
        if (!hint.found) {                                            // :7978-7994 X sai: ô lời giải đang MARK thô
            for (r = 0; r < size && !hint.found; r++) {
                for (c = 0; c < size; c++) {
                    if (solution && solution[r] && solution[r][c] && rawBoard[r][c] === MARK) {
                        hint = {
                            found: true, strategy: '', cell: V(r, c), unit_cells: [V(r, c)],
                            description: MDData.tr('HINT_WRONG_MARK'), wrong_mark: true
                        };
                        break;
                    }
                }
            }
        }
        if (!hint.found) hint = findR1Hint(board, size, regions);    // :7995-7996
        if (!hint.found) hint = findR2Hint(board, size, regions);    // :7997-7998
        if (!hint.found) hint = findR3R4Hint(board, size, regions, reverse);   // :7999-8001
        if (!hint.found) hint = findChainHint(board, size, regions); // :8002-8003
        if (!hint.found) return { found: false, status: opts.bankSp ? 'locate' : 'none' };   // :8004-8008 không trừ lượt

        var ui = { board_hint_cells: [], board_key_cell: V(-1, -1), board_preview_cells: [] };
        if (strategyOf(hint, '') === 'R1_mark') {                     // :8009-8012
            ui.board_key_cell = get(hint, 'cat_cell', V(-1, -1));
        } else if (has(hint, 'cell')) {                               // :8013-8022 R1 / X sai / chuỗi
            var focus = get(hint, 'cell', V(-1, -1)), uc = get(hint, 'unit_cells', []);
            for (i = 0; i < uc.length; i++) if (rawBoard[uc[i].x][uc[i].y] === CAT) { focus = uc[i]; break; }
            ui.board_key_cell = focus;
        } else {                                                      // :8023-8027 R2 / R3 / R4 / R3b / R4b
            ui.board_hint_cells = get(hint, 'highlight_cells', []).slice();
        }
        // :8028-8033 _consume_tool(HINT), USE_HINT, mark_current_level_dirty, DDA — việc của trang (status 'show')

        var chain = get(hint, 'chain', {});                           // :8035-8075 chuỗi độ sâu 0
        if (!isEmptyDict(chain) && get(chain, 'steps', []).length === 0) {
            var key = get(hint, 'cell', V(-1, -1)), type = get(chain, 'contra_type', ''), idx = get(chain, 'contra_index', 0);
            var contra = contraCells(rawBoard, size, regions, type, idx), all = [];
            if (key.x >= 0) { all.push(key); ui.board_preview_cells.push(key); }   // play_r2_preview_cell
            for (i = 0; i < contra.length; i++) if (!same(contra[i], key)) all.push(contra[i]);
            hint.contra_cells = contra;
            ui.board_hint_cells = all.slice();                        // set_hint_cells(_all_cells, _key)
            ui.board_key_cell = key;
            hint.description = MDData.fmt(MDData.tr('HINT_CONTRA_FULL'), [contraName(type, idx, opts)]);
            hint.unit_cells = all;
        }
        enrich(hint, opts);                                           // :8077

        var hc = get(hint, 'cell', V(-1, -1)), hs = strategyOf(hint, '');   // :8079-8091
        var hcState = hc.x >= 0 ? rawBoard[hc.x][hc.y] : EMPTY;
        if (hc.x >= 0 && hs !== 'R1_mark' && hs !== 'R2' && hs !== 'R3' && hs !== 'R4' && hs !== 'R3b' && hs !== 'R4b' &&
            hcState === MARK) {
            hint.description = MDData.tr('HINT_WRONG_MARK');
            hint.wrong_mark = true;
        }

        var ov = overlayOf(hint);                                     // :8096 _hint_overlay.show_hint
        ui.label = ov.label;
        ui.text = ov.text;
        ui.detail = ov.detail;
        ui.detail_text = '';
        ui.detail_cells = [];
        ui.detail_steps = [];
        if (ov.detail) detailOf(hint, rawBoard, size, regions, opts, ui);
        ui.highlights = highlightsOf(hint, rawBoard, size, regions); // :8097
        ui.apply = applyPlan(hint, rawBoard, size, regions);
        hint.status = 'show';
        hint.ui = ui;
        return hint;
    }

    // ---------------------------------------------------------------- nhắc nhàn rỗi (nút Locate / Hint lắc)

    // trạng thái thuần thay cho _idle_time / _idle_hint_play_time / _idle_hint_round_count / _bt._idle_hint_btn
    function idleNew() { return { idle_time: 0, play_time: 0, round_count: 0, playing: '' }; }

    // BGP:2047-2053 _select_idle_tool_kind: cả hai cùng còn / cùng hết → 50/50, không thì cái còn hàng (không bao giờ Mouse)
    function selectIdleToolKind(locateN, hintN) {
        if ((locateN > 0) === (hintN > 0)) return _random() < 0.5 ? 'hint' : 'locate';
        return locateN > 0 ? 'locate' : 'hint';
    }

    // BGP:2843-2850 _can_show_idle_hint; ctx = {visible, isComplete, wrongGuessPending, overlayVisible}
    function canShowIdleHint(st, ctx) {
        var baseOk = ctx.visible !== false && !ctx.isComplete && !ctx.wrongGuessPending && !ctx.overlayVisible;
        if (!baseOk) return false;
        return st.round_count < K.IDLE_HINT_MAX_ROUNDS;
    }

    // BGP:2031-2041 phần nhắc trong _process(delta). ctx thêm {locate, hint} = số công cụ trong kho.
    // Trả 'stop' (dừng clip tool_loop → RESET, bottom_tools.gd:264-270), 'hint' / 'locate' (gọi play_idle_hint(kind);
    // chạy được thì idlePlayed) hoặc ''.
    function idleTick(st, delta, ctx) {
        ctx = ctx || {};
        if (st.playing) {
            st.play_time += delta;
            if (st.play_time >= K.IDLE_HINT_REPEAT_PLAY_SEC) { st.playing = ''; st.idle_time = 0; return 'stop'; }
        }
        if (!canShowIdleHint(st, ctx)) return '';
        st.idle_time += delta;
        if (st.idle_time >= K.IDLE_HINT_DELAY && !st.playing) return selectIdleToolKind(ctx.locate || 0, ctx.hint || 0);
        return '';
    }

    // BGP:2056-2064 sau khi bottom_tools.play_idle_hint(kind) trả true (nút có clip tool_loop)
    function idlePlayed(st, kind) { st.playing = kind; st.play_time = 0; st.round_count += 1; }

    // BGP:2043-2045 _reset_idle_hint (chạm bàn :4624, nút Hint :7957 / Locate :4063 / Mouse :1157 / Draft :2103, :2142;
    // ẩn trang :6931-6932 cũng vậy): trả kind đang lắc để UI dừng clip. Về foreground (:1960) chỉ đặt st.idle_time = 0.
    function idleReset(st) { var was = st.playing; st.idle_time = 0; st.playing = ''; return was; }

    // game_page.gd:1624-1626, daily_game_page.gd:400-402 vào màn: reset + cho nhắc lại một lần
    function idleLevelStart(st) { var was = idleReset(st); st.round_count = 0; return was; }

    return {
        CellState: CellState,
        K: K,
        PALETTE: PALETTE,
        setRandom: function (fn) { _random = fn || Math.random; },
        fold: fold,
        solFromCols: solFromCols,
        hasCell: hasCell,
        isBlank: isBlank,
        findMarkHint: findMarkHint,
        findR1Hint: findR1Hint,
        findR2Hint: findR2Hint,
        findR3R4Hint: findR3R4Hint,
        findChainHint: findChainHint,
        computeCellRanks: computeCellRanks,
        rankOf: rankOf,
        computeR4PlusCells: computeR4PlusCells,
        replayHintSteps: replayHintSteps,
        next: next,
        applyPlan: applyPlan,
        colorBB: colorBB,
        regionColor: regionColor,
        idleNew: idleNew,
        idleTick: idleTick,
        idlePlayed: idlePlayed,
        idleReset: idleReset,
        idleLevelStart: idleLevelStart,
        selectIdleToolKind: selectIdleToolKind,
        // nội bộ, mở cho test gốc (test_hint_engine_hint_func.gd)
        _canPlace: function (r, c, board, size, regions) { return canPlace(r, c, board, size, regions, pieces(board, size, regions)); },
        _genSubsets: genSubsets,
        _reverseStrategyName: reverseStrategyName,
        _unitsWithoutPiece: unitsWithoutPiece,
        _applyR2Marks: applyR2Marks,
        _applyR3Marks: applyR3Marks
    };
})();
