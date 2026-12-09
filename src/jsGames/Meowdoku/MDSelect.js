// FILE: src/jsGames/Meowdoku/MDSelect.js
/**
 * MDSelect — mọi thứ quyết định NGƯỜI CHƠI NHẬN ĐỀ NÀO (người mới, nhóm control: normal_level = 11709 = NL11709Strategy,
 * golden_fish_func = 1, dc_level = 0, dc_costume = 0, dc_beat_percent = 0, health_points_rule "{1,end,3}",
 * region_color = 2, normal_endgame_save bật, StaleEndgameGate tắt). Port từ Meowdoku 1.19.1 (đường dẫn tính từ project\):
 *   scripts/module/gameplay/selector/** (LevelSelector, NL11709Strategy, modifier, cursor, delivery, SpecialProvider),
 *   scripts/module/gameplay/model/level_data.gd (build_pools / pick_at / resolve_strategy / strategy_to_*),
 *   scripts/module/game_state/game_state.gd (DDA, cờ sạch/bẩn, retry, pre-cat, daily first easy, cá vàng, daily),
 *   scripts/module/golden_fish/** (GoldenFishGate, GoldenFishSelector), gameplay/core/pre_cat_decider.gd,
 *   scripts/module/game/view/game_page.gd (on_show / _setup_entry_* / _resolve_pre_cat / phục hồi endgame snapshot),
 *   scripts/module/daily/** (daily_game_page.gd, daily_stats.gd, daily_entry_state.gd), tutorial/view/tutorial_page.gd.
 * Dữ liệu đề + biến hình + màu + luật bàn: MDLevels (nạp trước). Ô pre-cat dùng MDHint.computeCellRanks nếu có.
 * Không đụng localStorage, không dựng UI. Ngẫu nhiên / thời gian tiêm được: setRandom(fn) (mặc định Math.random),
 * setNow(fn) (ms epoch, mặc định Date.now); ngày dùng giờ địa phương như Time.get_date_dict_from_system.
 *
 * ===== API =====
 * setRandom(fn) / setNow(fn) / setSaver(fn(stateObj)) — saver được gọi sau mỗi lời gọi công khai làm đổi trạng thái lưu.
 * getState() -> bản sao JSON trạng thái lưu (người gọi lưu localStorage 'md_sel'); setState(obj) nạp (thiếu khoá = mặc định);
 * defaultState() -> trạng thái cài mới; onColdStart() -> xoá cờ chỉ sống trong phiên (gọi khi vào Meowdoku từ portal / mở app).
 * startLevel(level, snapshot?) -> Result   — vào màn từ Home / "Next" / bỏ qua cá vàng (on_show {level_index}).
 * retryLevel(level, snapshot?) -> Result   — nút chơi lại của trang thua (game_fail_page.gd:916-929).
 * restartLevel(prevResult) -> Result       — chơi lại trong màn (game_page.gd:3168-3239): ĐÃ tự gọi onLevelFailed.
 *   snapshot = endgame snapshot người gọi đang lưu (dạng _build_endgame_snapshot, game_page.gd:4848-4972: version 2, size,
 *   r, id, seed, regionMap, solution (cột theo hàng), level, bank_source, bank_source_main, bank_tier, prefill_positions,
 *   spRegion, kind, pre_type, lives, placed_cats, marks, errors [[r,c]], + phần UI); snapshotBase(result) dựng phần chọn đề.
 * Result = { mode: 'new' | 'retry' | 'restore' | 'fail' (chọn đề hỏng -> về Home, game_page.gd:1336-1341),
 *   config: _level_config (khoá dưới đây), puzzle: {regions 2D int, solution 2D bool}, color_map: [chỉ số màu theo vùng],
 *   kind: 1 MAIN | 3 GOLDEN_FISH_INSERT, is_hard, pre_type ('0' / '1' / '2' / '1&2'...), pre_cat_position {x: hàng, y: cột}
 *   ((-1,-1) = không), lives (mạng lúc vào), puzzle_id ('' nếu không phải 'new'), strategy_steps [5], daily_first_easy
 *   (màn hạ độ khó đầu ngày), clear_snapshot (người gọi xoá endgame snapshot), auto_won [{level, kind}] (snapshot đã đủ mèo:
 *   đã tính thắng như game_page.gd:2272-2298, người gọi chạy phần thưởng / streak nếu cần) }.
 * config khi mode 'new' (game_page.gd:1979-2026 + :1404):
 *   level            số màn
 *   size             cỡ bàn
 *   rank             hạng giao (_delivery_rank)
 *   seed             0 (seed gốc không ship — chỉ để log / snapshot)
 *   prefill_count    1 nếu có ô gợi sẵn L1-10, ngược lại 0 (KHÔNG tính mèo pre-cat)
 *   prefill_positions [[r, c], ...] — ô gợi sẵn + mèo pre-cat (nếu có, nối cuối)
 *   bank_source      'regular' | 'lkstyle' | 'gc' | 'lk_mod' | 'sp' | 'lk' | 'onefish'
 *   bank_source_main nguồn trên đường main (L>=51) / '' (legacy, sp, lk, onefish)
 *   bank_idx         chỉ số 1-based trong pool nguồn
 *   bank_tier        'N' | 'H' | ''
 *   bank_transform   0..7 biến hình đã áp
 *   rating           0 (không ship)
 *   is_elo_delivery  false;  eloRating / _elo_e / _elo_k / _elo_player_rating  -1
 *   custom_color_map colorMap của đề (chỉ SP) hoặc []
 *   patternRegions   [] hoặc vùng hoạ tiết SP
 *   spRegion         vùng intro đặc biệt (SP / LK / LKModified) hoặc []
 *   kind             1 | 3
 *   _rec_qid '' / _rec_decision_id '' / _rec_slot_index -1 / _rec_rhythm_state '' / _rec_selection_status '' /
 *   _rec_fallback_reason '' / _rec_intended_optimal_qid '' / _rec_is_explore false   (server rec tắt ở control)
 *   pace_group 0 / pace_score 0   ;   pre_cat_swap_type '0'
 *   life_cap         3 (cá vàng 1)
 * config khi mode 'retry' | 'restore' (game_page.gd:1719-1749 + :1404): level, size, rank, seed, prefill_count (0),
 *   prefill_positions, bank_idx, bank_params (bản sao params bank — retry params / restart / restore), bank_source,
 *   bank_source_main, bank_tier, rating, is_elo_delivery, eloRating, _elo_e, _elo_k, _elo_player_rating,
 *   restore_state ({} hoặc {placed_cats, marks, errors, pre_type}), patternRegions, spRegion, kind, pace_group,
 *   pace_score, life_cap. (Không có custom_color_map / bank_transform: màu đọc bank_params.custom_color_map.)
 * colorMapFor(config, regions) -> màu như _compute_color_map_for_current (game_page.gd:4426-4438).
 * Sự kiện (gương GameState): onLevelWon(level, kind) · onLevelFailed(level, kind) · onRevive() · onToolUsed(tool, consumed)
 *   · onBackExit(level) · onGoldenFishSkipped(level) · markPreCatFxPlayed(level) / isPreCatFxPlayed(level).
 *   Luật sạch / bẩn: màn THẮNG SẠCH (cộng chuỗi DDA) khi cờ bẩn còn tắt lúc thắng. Cờ bẩn BẬT khi: dùng mouse / draft /
 *   locate thành công, dùng hint (luôn, kể cả không tốn vật phẩm), thoát bằng back / bánh răng, thua (onLevelFailed, cả
 *   restartLevel). Cờ bẩn TẮT khi: dựng đề mới (mode 'new'), vào lại retry từ Home (cached retry, game_page.gd:1289),
 *   phục hồi snapshot (:2427), và sau mỗi lần thắng. Cờ không lưu: mở lại app = sạch (game_state.gd:725-737).
 * Truy vấn: getCurrentLevel · getCurrentStrategy · resolveKind(level) · isHardLevel · isSpecialLevel · getSize(level) ·
 *   nextLevelIndex(level, kind) · getRetryPuzzle(level) · isGoldenFishPending · lastSelect() (chẩn đoán lần chọn cuối).
 * Daily: dailyEntryState() -> DAILY.LOCKED/NORMAL/DONE/REPLAY · dailyClick() -> {open, toast} · ensureMaxDailyAdvanced() ·
 *   dailyConfig() -> {config, puzzle, color_map, lives 3, start_date, day_offset} · beatPercent(sec, rank, size) ·
 *   onDailyWon(dailyResult, elapsedSec) -> beat% · dailyDoneTimeText() · dailyTopPercent() -> {top, decimals}.
 *   config daily (daily_game_page.gd:245-260): size, rank, tier ('N'), is_daily (true), seed (0), daily_index (ô ảo),
 *   daily_transform (0..7, cũng là seed màu :358-359), bank_source ('regular' | 'lkstyle' khi level > 200), bank_idx,
 *   bank_transform, prefill_count (0), prefill_positions ([]), rating (0); onDailyWon thêm elapsed_sec, beat_percent (:847, :858).
 * Tutorial: tutorialConfig() -> {size 4, regions, color_map, solution (2D bool), solution_cells [{x, y}]}.
 * PANDOKU — chơi lại màn đã qua (không có trong gốc; định dạng lưu ở mục "chơi lại" cuối file):
 *   maxPassedLevel() = current_level - 1 · hasReplay(lv) (1 <= lv <= maxPassedLevel) · hasReplayRecord(lv) (đề đúng đã ghi)
 *   · replayLevel(lv) -> Result mode 'replay' ('fail' nếu lv chưa qua), replay_exact (đề đã ghi / đề tất định dự phòng);
 *   KHÔNG đổi trạng thái chọn đề, không đọc / xoá endgame snapshot. restartLevel(prev) với prev.config.replay = replayLevel.
 *   getHistory() / setHistory(obj) / setHistSaver(fn(histObj)) — người gọi lưu localStorage 'md_hist' (MDState).
 *   onLevelWon + snapshot tự thắng ghi đề của màn (trước khi xoá retry).
 *
 * ===== TRẠNG THÁI LƯU (getState / setState; mặc định = cài mới, game_state.gd:40-673) =====
 *   v 1 · current_level 1 · current_strategy 1 · consecutive_clean_wins 0 · last_level_clean_win false ·
 *   consecutive_fails 0 · consecutive_retry_levels 0 · retry_tracking_strategy 0 ·
 *   bank_progress {"sz_rank[_H]": int} · main_bank_progress {"sz_rank[_H]": {idx, since_lk, transform, lk_mod, regular,
 *   lkstyle}} · lkmod_progress {"sz_rank": {idx}} · recent_puzzles [{puzzle_id, level}] (cũ trước, tối đa 100) ·
 *   retry_puzzle_level 0 · retry_puzzle_params {} (dạng RetryPuzzleBuilder.build + patternRegions) ·
 *   pre_cat_fail_lv 0 · pre_cat_fail_count 0 · pre_cat_revived_this_level false · pre_cat_pending_hard /
 *   pre_cat_pending_struggle / pre_cat_pending_demote false · pre_cat_lock_lv 0 · pre_cat_lock_pre_type '0' ·
 *   pre_cat_lock_pos {x -1, y -1} · pre_cat_fx_played_lv 0 · daily_first_easy_date '' · daily_completed_date '' ·
 *   max_daily_date '' · daily_elapsed_sec 0 · daily_beat_percent 0 · daily_best_beat_percent 0 ·
 *   golden_fish_streak_count 0 · golden_fish_pending false · golden_fish_insert_delivered 0 · onefish_progress {"sz_rank": int}
 *   · onefish_used_bits {"sz_rank": [byte...]} · onefish_cycle_rounds {"sz_rank": int} · onefish_shuffle_group -1 ·
 *   onefish_pick_switch_anchor 0.
 * Cờ chỉ trong phiên (reset ở onColdStart): current_level_dirty, current_level_retried, demoted_this_level,
 *   dda_tool_or_revive_used, dda_revive_used, dda_pending_demote, is_daily_first_easy_level,
 *   daily_first_easy_available / _evaluated (game_state.gd:725-737, :799-800 — _save_data không ghi các cờ này).
 */
var MDSelect = (function () {
    // ------------------------------------------------------------------ hằng (nguồn gốc ghi cạnh)
    var KIND = { MAIN: 1, GOLDEN_FISH_HARD: 2, GOLDEN_FISH_INSERT: 3 };          // level_kind.gd:26
    var DAILY = { LOCKED: 0, NORMAL: 1, DONE: 2, REPLAY: 3 };                     // daily_entry_state.gd:23
    var SIZES_1_10 = [4, 5, 6, 6, 8, 6, 7, 8, 9, 7];                              // size_modifier.gd:4
    var SIZES_11_PLUS = [8, 10, 10, 9, 10, 10, 9, 10, 10, 10];                    // size_modifier.gd:5
    var SPECIAL_LEVELS = {                                                         // special_provider.gd:4-23 (chỉ số 1-based)
        10: ['sp', 44], 20: ['sp', 45], 30: ['sp', 36], 40: ['sp', 9], 50: ['sp', 37], 55: ['sp', 7], 60: ['sp', 34],
        62: ['sp', 8], 70: ['sp', 32], 75: ['sp', 6], 80: ['sp', 43], 90: ['sp', 33], 100: ['sp', 5], 123: ['sp', 1],
        200: ['lk', 30], 250: ['lk', 75], 314: ['lk', 141], 456: ['sp', 2]
    };
    var TRANSFORM_COUNT = 8;                                                       // level_data.gd:95
    var COARSE_SINGLE_LIMIT = 2, MAX_RANK_PROBE = 7, RELAX_PHASE_COUNT = 7;        // nl_11709_strategy.gd:47-51
    var AB_SINGLE_LIMIT = 1;            // single_region_num_config.gd:35, :46-47 (SINGLE_LIMIT_BASELINE)
    var WEIGHTS_R3 = [30, 70], WEIGHTS_R4 = [20, 30, 50];                          // nl_11502_strategy.gd:33-34
    var FIXED_R1_UPPER = 5;                                                        // nl_11709_strategy.gd:167
    var RECENT_PUZZLES_LIMIT = 100;                                                // game_state.gd:570
    var STRATEGY_ENGAGEMENT_MIN_LEVEL = 6;                                         // game_state.gd:3943-3944
    var INSERT_MODE_MIN_LEVEL = 51, INSERT_INTERVAL = 4;                          // golden_fish_gate.gd:32, :37
    var INSERT_RANK_MIN = 3, INSERT_RANK_MAX = 4, INSERT_FIRST_SIZE = 7;          // golden_fish_gate.gd:47-48, :78
    var INSERT_SIZE_CYCLE = [8, 9, 10];                                            // golden_fish_gate.gd:219
    var GOLDEN_GROUP = 1;                // golden_fish_func = VALUE_ON (golden_fish_func_config.gd:35, :151-152)
    var PRE_TYPE_NONE = '0';                                                       // pre_cat_decider.gd:28
    var SCENE_HARD_NEXT = 1, SCENE_CONSECUTIVE_FAIL = 2, SCENE_DEMOTE = 3;        // pre_cat_decider.gd:23-25
    var PRE_CAT_MIN_LEVEL = 20;                                                    // game_page.gd:4228 (lv <= 20 bỏ)
    var LIFE_CAP = 3;                    // health_points_rule "{1,end,3}" (health_points_rule_config.gd:20, :27, :44-56)
    var ENDGAME_SNAPSHOT_VERSION = 2;                                              // game_state.gd:588
    var DAILY_UNLOCK_LEVEL = 21;                                                   // daily_entry_state.gd:25
    var DAILY_BASE = [2026, 4, 21];                                                // daily_game_page.gd:149-151
    var TUTORIAL_SOLUTION = [{ x: 0, y: 2 }, { x: 1, y: 0 }, { x: 2, y: 3 }, { x: 3, y: 1 }];   // tutorial_page.gd:9-11

    // ------------------------------------------------------------------ tiêm ngẫu nhiên / thời gian / lưu
    var _rand = Math.random;
    var _nowFn = function () { return Date.now(); };
    var _saver = null;
    function setRandom(fn) { _rand = typeof fn === 'function' ? fn : Math.random; }
    function setNow(fn) { _nowFn = typeof fn === 'function' ? fn : function () { return Date.now(); }; }
    function setSaver(fn) { _saver = typeof fn === 'function' ? fn : null; }

    // randi_range(lo, hi) của Godot: đều trong [lo, hi]
    function _randiRange(lo, hi) {
        var v = lo + Math.floor(_rand() * (hi - lo + 1));
        return v > hi ? hi : (v < lo ? lo : v);
    }

    function _pad2(n) { return n < 10 ? '0' + n : '' + n; }
    function _dateStr(d) { return d.getFullYear() + '-' + _pad2(d.getMonth() + 1) + '-' + _pad2(d.getDate()); }
    function _todayStr() { return _dateStr(new Date(_nowFn())); }                 // game_state.gd:4672-4674

    // ------------------------------------------------------------------ tiện ích Dictionary
    function _has(o, k) { return o !== null && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k); }
    function _get(o, k, d) { return _has(o, k) ? o[k] : d; }               // = Dictionary.get(k, d)
    function _isEmpty(o) {
        if (!o) return true;
        if (Array.isArray(o)) return o.length === 0;
        for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) return false;
        return true;
    }
    function _clone(o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); }
    function _isGolden(kind) { return kind === KIND.GOLDEN_FISH_HARD || kind === KIND.GOLDEN_FISH_INSERT; }   // level_kind.gd:30-31

    // ------------------------------------------------------------------ trạng thái
    function defaultState() {
        return {
            v: 1,
            current_level: 1, current_strategy: 1,
            consecutive_clean_wins: 0, last_level_clean_win: false, consecutive_fails: 0,
            consecutive_retry_levels: 0, retry_tracking_strategy: 0,
            bank_progress: {}, main_bank_progress: {}, lkmod_progress: {},
            recent_puzzles: [],
            retry_puzzle_level: 0, retry_puzzle_params: {},
            pre_cat_fail_lv: 0, pre_cat_fail_count: 0, pre_cat_revived_this_level: false,
            pre_cat_pending_hard: false, pre_cat_pending_struggle: false, pre_cat_pending_demote: false,
            pre_cat_lock_lv: 0, pre_cat_lock_pre_type: PRE_TYPE_NONE, pre_cat_lock_pos: { x: -1, y: -1 },
            pre_cat_fx_played_lv: 0,
            daily_first_easy_date: '',
            daily_completed_date: '', max_daily_date: '', daily_elapsed_sec: 0,
            daily_beat_percent: 0, daily_best_beat_percent: 0,
            golden_fish_streak_count: 0, golden_fish_pending: false, golden_fish_insert_delivered: 0,
            onefish_progress: {}, onefish_used_bits: {}, onefish_cycle_rounds: {},
            onefish_shuffle_group: -1, onefish_pick_switch_anchor: 0
        };
    }

    function _freshRt() {
        return {
            current_level_dirty: false, current_level_retried: false, demoted_this_level: false,
            dda_tool_or_revive_used: false, dda_revive_used: false, dda_pending_demote: false,
            is_daily_first_easy_level: false,
            daily_first_easy_available: false, daily_first_easy_evaluated: false,
            last_select: null,
            delivered: null               // PANDOKU: đề _run giao lần cuối (màn > 0) — ghi lịch sử lúc thắng
        };
    }

    var S = defaultState();
    var RT = _freshRt();
    var H = _defaultHist();               // PANDOKU: lịch sử đề đã thắng (khoá lưu riêng 'md_hist', xem mục chơi lại)
    var _histSaver = null, _histDirty = false;

    function getState() { return _clone(S); }

    function setState(obj) {
        var d = defaultState(), k;
        if (obj && typeof obj === 'object') {
            for (k in d) {
                if (!_has(d, k) || !_has(obj, k)) continue;
                var v = obj[k], dv = d[k];
                if (dv !== null && typeof dv === 'object') {
                    if (v !== null && typeof v === 'object' && Array.isArray(v) === Array.isArray(dv)) d[k] = _clone(v);
                } else if (typeof v === typeof dv) d[k] = v;
            }
        }
        S = d;
    }

    function onColdStart() { RT = _freshRt(); }

    // bọc API công khai: trạng thái lưu đổi thì gọi saver (thay cho _save_data của GameState); lịch sử đề đổi thì
    // gọi saver riêng của nó (khoá 'md_hist')
    function _api(fn) {
        return function () {
            var before = _saver ? JSON.stringify(S) : null;
            var out = fn.apply(null, arguments);
            if (_saver) {
                var after = JSON.stringify(S);
                if (after !== before) _saver(JSON.parse(after));
            }
            if (_histDirty) {
                _histDirty = false;
                if (_histSaver) _histSaver(_clone(H));
            }
            return out;
        };
    }

    // ------------------------------------------------------------------ GameState: tiến độ bank (game_state.gd:3345-3397)
    function _pkey(sz, rank, tier) { return sz + '_' + rank + (tier === 'H' ? '_H' : ''); }
    function _getBankIndex(sz, rank, tier) { return _get(S.bank_progress, _pkey(sz, rank, tier), 0) | 0; }
    function _advanceBankIndex(sz, rank, tier) {
        var k = _pkey(sz, rank, tier);
        S.bank_progress[k] = (_get(S.bank_progress, k, 0) | 0) + 1;
    }
    function _getMainProgress(sz, rank, tier) {
        var k = _pkey(sz, rank, tier);
        if (!_has(S.main_bank_progress, k)) S.main_bank_progress[k] = { lk_mod: 0, regular: 0, lkstyle: 0, transform: 0 };
        return S.main_bank_progress[k];
    }
    function _setMainProgress(sz, rank, tier, prog) { S.main_bank_progress[_pkey(sz, rank, tier)] = prog; }
    function _getLkmodProgress(sz, rank) {
        var k = sz + '_' + rank;
        if (!_has(S.lkmod_progress, k)) S.lkmod_progress[k] = { idx: 0 };
        return S.lkmod_progress[k];
    }
    function _setLkmodProgress(sz, rank, prog) { S.lkmod_progress[sz + '_' + rank] = prog; }

    // ------------------------------------------------------------------ GameState: retry / recent / pre-cat
    function getRetryPuzzle(level) {                                              // game_state.gd:3046-3049
        if (S.retry_puzzle_level === level && !_isEmpty(S.retry_puzzle_params)) return S.retry_puzzle_params;
        return {};
    }
    function _clearRetryPuzzle() { S.retry_puzzle_level = 0; S.retry_puzzle_params = {}; }   // :3072-3075

    function _findRecentPuzzle(pid) {                                             // :3613-3618 (mới nhất trước)
        for (var i = S.recent_puzzles.length - 1; i >= 0; i--) {
            if (S.recent_puzzles[i].puzzle_id === pid) return _clone(S.recent_puzzles[i]);
        }
        return null;
    }

    // :3624-3641 — bản ghi gốc còn v / nl / src / ts / ảnh tiến độ: chỉ để log trùng đề; chọn đề chỉ đọc puzzle_id + level
    function _finalizeSelectedPuzzle(level, pid, retryParams) {
        S.recent_puzzles.push({ puzzle_id: pid, level: level });
        while (S.recent_puzzles.length > RECENT_PUZZLES_LIMIT) S.recent_puzzles.shift();
        S.retry_puzzle_level = level;
        S.retry_puzzle_params = _clone(retryParams);
    }

    function _consumePreCatPending() {                                            // :3092-3103
        var out = { hard: S.pre_cat_pending_hard, struggle: S.pre_cat_pending_struggle, demote: S.pre_cat_pending_demote };
        S.pre_cat_pending_hard = false;
        S.pre_cat_pending_struggle = false;
        S.pre_cat_pending_demote = false;
        return out;
    }
    function _getPreCatLock(lv) {                                                 // :3106-3109
        if (lv > 0 && S.pre_cat_lock_lv === lv) {
            return { locked: true, pre_type: S.pre_cat_lock_pre_type, position: { x: S.pre_cat_lock_pos.x, y: S.pre_cat_lock_pos.y } };
        }
        return { locked: false, pre_type: PRE_TYPE_NONE, position: { x: -1, y: -1 } };
    }
    function _setPreCatLock(lv, preType, pos) {                                   // :3112-3116
        S.pre_cat_lock_lv = lv;
        S.pre_cat_lock_pre_type = preType;
        S.pre_cat_lock_pos = { x: pos.x, y: pos.y };
    }
    function isPreCatFxPlayed(lv) { return lv > 0 && S.pre_cat_fx_played_lv === lv; }    // :3119-3120
    function markPreCatFxPlayed(lv) { if (lv > 0) S.pre_cat_fx_played_lv = lv; }         // :3123-3127

    // ------------------------------------------------------------------ GameState: daily first easy (game_state.gd:1077-1132)
    function _evaluateDfe(snap) {
        if (RT.daily_first_easy_evaluated) return;
        RT.daily_first_easy_evaluated = true;
        var today = _todayStr();
        if (S.daily_first_easy_date >= today) {
            RT.daily_first_easy_available = false;
            return;
        }
        if (!_isEmpty(snap)) {
            var sl = _get(snap, 'level', 0) | 0, lives = _get(snap, 'lives', 0) | 0;
            if (sl === S.current_level && lives > 0) {
                var pc = _get(snap, 'prefill_positions', []).length;
                var uc = _get(snap, 'placed_cats', []).length - pc;
                if (uc > 0 || _get(snap, 'marks', []).length > 0 || _get(snap, 'errors', []).length > 0) {
                    S.daily_first_easy_date = today;            // có thao tác dở -> mất cơ hội hôm nay
                    RT.daily_first_easy_available = false;
                    return;
                }
            }
        }
        RT.daily_first_easy_available = true;
    }
    function _consumeDfe() {
        S.daily_first_easy_date = _todayStr();
        RT.daily_first_easy_available = false;
    }
    function _advanceDfeDate() {                     // qua ngày giữa phiên + mở ván mới -> dùng luôn cơ hội hôm nay
        var today = _todayStr();
        if (S.daily_first_easy_date >= today) return;
        S.daily_first_easy_date = today;
        RT.daily_first_easy_available = false;
    }

    // ------------------------------------------------------------------ luật màn
    function getSize(lv) {                                                        // size_modifier.gd:7-12
        if (lv < 1) return 0;
        if (lv <= 10) return SIZES_1_10[lv - 1];
        return SIZES_11_PLUS[(lv - 11) % 10];
    }
    function isHardLevel(lv) { return lv >= 21 && lv % 10 === 0; }              // level_selection_strategy.gd:53-54
    function isSpecialLevel(lv) { return _has(SPECIAL_LEVELS, lv); }             // level_data.gd:6-7
    function _strategyToRank(s) { return s === 5 ? 4 : (s === 6 || s === 7 ? 5 : s); }   // level_data.gd:11-16
    function _strategyToTier(s) { return s === 5 || s === 7 ? 'H' : 'N'; }               // level_data.gd:19-23
    function _resolveStrategy(lv, cur, fixedUpper) {                              // level_data.gd:403-408
        if (lv <= fixedUpper) return 1;
        if (lv >= 51) return Math.max(cur, 2);
        return cur;
    }
    function resolveKind(level) {               // golden_fish_gate.gd:136-140, :172-173 (golden_fish_func bật)
        return KIND.MAIN;                       // PANDOKU lõi (anh 01/11): bỏ màn cá vàng chèn giữa
    }
    function nextLevelIndex(level, kind) {                                        // game_win_page.gd:1049-1058
        if (level <= 0) return 0;
        return kind === KIND.GOLDEN_FISH_INSERT ? level : level + 1;
    }

    // ------------------------------------------------------------------ pool + bốc đề (level_data.gd:262-401)
    function _buildPools(sz, rank, tier, strict, includeLkMod) {
        var D = MDLevels, isMain = includeLkMod;
        var regular = tier !== '' ? D.getLevelsByTier(sz, rank, tier) : D.getLevels(sz, rank);
        var lkstyle = tier !== '' ? D.getLkStyleLevelsByTier(sz, rank, tier) : D.getLkStyleLevels(sz, rank);
        if (tier !== '' && !regular.length && !lkstyle.length) {
            regular = D.getLevels(sz, rank);
            lkstyle = D.getLkStyleLevels(sz, rank);
        }
        if ((includeLkMod || isMain) && sz === 10 && (rank === 3 || rank === 4)) regular = [];   // :277-278
        var gc = [];
        if ((sz === 10 && rank === 1) || sz === 11) {                                            // :280-284
            gc = tier !== '' ? D.getGcLevelsByTier(sz, rank, tier) : D.getGcLevels(sz, rank);
            if (tier !== '' && !gc.length) gc = D.getGcLevels(sz, rank);
        }
        var lkMod = [];
        if (includeLkMod) {                                                                       // :285-297
            var all = D.getLkModifiedLevels();
            for (var i = 0; i < all.length; i++) {
                var e = all[i];
                if (D.LK_MOD_RESERVED.indexOf(e._i) >= 0) continue;
                if ((_get(e, 'size', 0) | 0) !== sz) continue;
                var er = strict ? _get(e, 'r', 1) | 0 : _get(e, 'maxR', _get(e, 'r', 1)) | 0;
                if (er !== rank) continue;
                lkMod.push(e);
            }
        }
        return { regular: regular, lkstyle: lkstyle, gc: gc, lk_mod: lkMod };
    }

    function _filterV113(regular) {                                   // nl_11709_strategy.gd:299-312 (bỏ mọi batch v113)
        var kept = [];
        for (var i = 0; i < regular.length; i++) if (regular[i].batch !== 'v113') kept.push(regular[i]);
        return kept;
    }

    function _transformEntry(e, t) {
        var sz = e.regionMap.length;
        if (t > 0 && sz > 0) {
            var x = MDLevels.applyTransform(e.regionMap, e.solution, sz, t);
            e.regionMap = x[0];
            e.solution = x[1];
        }
    }

    function _pickAt(pools, pos, rank, tier) {
        var idx = pos.idx | 0, sinceLk = pos.since_lk | 0, transform = pos.transform | 0, lkIdx = pos.lk_idx | 0;
        var reg = pools.regular, lks = pools.lkstyle, gc = pools.gc, lkm = pools.lk_mod;
        var raw, source, sidx, e;
        if (pos.is_main_path) {                                                   // :340-380
            if (sinceLk >= 4 && lkIdx < lkm.length) { raw = lkm[lkIdx]; source = 'lk_mod'; sidx = lkIdx + 1; }
            else if (idx < reg.length) { raw = reg[idx]; source = 'regular'; sidx = idx + 1; }
            else if (idx < reg.length + lks.length) { raw = lks[idx - reg.length]; source = 'lkstyle'; sidx = idx - reg.length + 1; }
            else if (idx < reg.length + lks.length + gc.length) {
                raw = gc[idx - reg.length - lks.length]; source = 'gc'; sidx = idx - reg.length - lks.length + 1;
            } else return null;
            e = MDLevels.decode(raw);
            if (source !== 'lk_mod') _transformEntry(e, transform);
            e._bank_source = source;
            e._bank_source_main = source;
            e._bank_idx = sidx;
            e._bank_tier = tier;
            e._bank_rank = rank;
            e._bank_transform = source === 'lk_mod' ? 0 : transform;
        } else {                                                                  // :381-399
            var total = reg.length + lks.length + gc.length;
            if (total === 0) return null;
            var real = idx % total;
            if (real < reg.length) { raw = reg[real]; source = 'regular'; sidx = real + 1; }
            else if (real < reg.length + lks.length) { raw = lks[real - reg.length]; source = 'lkstyle'; sidx = real - reg.length + 1; }
            else { raw = gc[real - reg.length - lks.length]; source = 'gc'; sidx = real - reg.length - lks.length + 1; }
            e = MDLevels.decode(raw);
            e._bank_source = source;
            e._bank_idx = sidx;
            e._bank_tier = tier;
            e._bank_rank = rank;
            e._bank_transform = 0;
        }
        // PaceEntryStamper.try_stamp: chỉ đóng dấu khi pos có _pace_group — hai cursor này không có (pace_entry_stamper.gd)
        return e;
    }

    // ------------------------------------------------------------------ cursor (cursor/*.gd)
    function _legacyTotal(p) { return p.regular.length + p.lkstyle.length + p.gc.length; }

    function LegacyCursor(sz, rank, tier, pools) {                              // legacy_bank_cursor.gd
        this.sz = sz; this.rank = rank; this.tier = tier;
        this.total = _legacyTotal(pools);
    }
    LegacyCursor.prototype.pos = function () {
        var idx = _getBankIndex(this.sz, this.rank, this.tier);
        return { idx: this.total > 0 ? idx % this.total : 0, since_lk: 0, transform: 0, lk_idx: 0, is_main_path: false };
    };
    LegacyCursor.prototype.advance = function () { _advanceBankIndex(this.sz, this.rank, this.tier); };
    LegacyCursor.prototype.rebind = function (pools) { this.total = _legacyTotal(pools); };
    LegacyCursor.prototype.budget = function () { return this.total; };

    function MainCursor(sz, rank, tier, pools) {                                  // main_bank_cursor.gd
        this.sz = sz; this.rank = rank; this.tier = tier;
        this._bind(pools);
        this._ensureSeeded();
        this._ensureRollover();
    }
    MainCursor.prototype._bind = function (p) {
        this.nReg = p.regular.length; this.nLks = p.lkstyle.length; this.nGc = p.gc.length; this.nLkm = p.lk_mod.length;
    };
    MainCursor.prototype._ensureSeeded = function () {                           // :63-73
        var prog = _getMainProgress(this.sz, this.rank, this.tier);
        if ((_get(prog, 'idx', -1) | 0) >= 0) return;
        var legacy = _getBankIndex(this.sz, this.rank, this.tier), denom = this.nReg + this.nLks;
        prog.idx = legacy > 0 && denom > 0 ? legacy % denom : 0;
        prog.since_lk = 0;
        _setMainProgress(this.sz, this.rank, this.tier, prog);
    };
    MainCursor.prototype._ensureRollover = function () {                         // :75-84 — hết vòng: idx 0, biến hình + 1
        var prog = _getMainProgress(this.sz, this.rank, this.tier), idx = _get(prog, 'idx', 0) | 0;
        var mainTotal = this.nReg + this.nLks + this.nGc;
        if (mainTotal <= 0 || idx < mainTotal) return;
        var t = ((_get(prog, 'transform', 0) | 0) + 1) % TRANSFORM_COUNT;
        _setMainProgress(this.sz, this.rank, this.tier, { idx: 0, since_lk: 0, transform: t });
    };
    MainCursor.prototype.pos = function () {                                      // :18-32
        this._ensureRollover();
        var prog = _getMainProgress(this.sz, this.rank, this.tier), lk = _getLkmodProgress(this.sz, this.rank);
        return {
            idx: _get(prog, 'idx', 0) | 0, since_lk: _get(prog, 'since_lk', 0) | 0, transform: _get(prog, 'transform', 0) | 0,
            lk_idx: _get(lk, 'idx', 0) | 0, is_main_path: true
        };
    };
    MainCursor.prototype.advance = function (entry) {                             // :34-47
        var prog;
        if (_get(entry, '_bank_source_main', '') === 'lk_mod') {
            var lk = _getLkmodProgress(this.sz, this.rank);
            lk.idx = (_get(lk, 'idx', 0) | 0) + 1;
            _setLkmodProgress(this.sz, this.rank, lk);
            prog = _getMainProgress(this.sz, this.rank, this.tier);
            prog.since_lk = 0;
        } else {
            prog = _getMainProgress(this.sz, this.rank, this.tier);
            prog.idx = (_get(prog, 'idx', 0) | 0) + 1;
            prog.since_lk = (_get(prog, 'since_lk', 0) | 0) + 1;
        }
        _setMainProgress(this.sz, this.rank, this.tier, prog);
    };
    MainCursor.prototype.rebind = function (pools) { this._bind(pools); this._ensureRollover(); };
    MainCursor.prototype.budget = function () { return (this.nReg + this.nLks + this.nGc + this.nLkm) * TRANSFORM_COUNT; };

    function _createCursor(lv, sz, rank, tier, pools) {                          // bank_cursor.gd:9-12
        return lv >= 51 ? new MainCursor(sz, rank, tier, pools) : new LegacyCursor(sz, rank, tier, pools);
    }

    // ------------------------------------------------------------------ delivery (delivery/*.gd)
    function _validateEntry(entry, lv) {                                          // final_level_validator.gd:13-65
        var src = String(_get(entry, '_bank_source_main', _get(entry, '_bank_source', '')));
        var raw = entry.regionMap || [], size = _get(entry, 'size', raw.length) | 0;
        if (src === 'sp' || src === 'lk') {
            entry.regionMap = MDLevels.intRegions(raw);
            entry.size = size;
            entry._delivery_size = size;
            entry._delivery_rank = _get(entry, '_bank_rank', 1) | 0;
            return true;
        }
        if (size <= 0 || raw.length !== size) return false;
        for (var r = 0; r < raw.length; r++) if (raw[r].length !== size) return false;
        entry.regionMap = MDLevels.intRegions(raw);
        entry.size = size;
        var sol = entry.solution || [];
        if (sol.length !== size) return false;
        for (var i = 0; i < sol.length; i++) if ((sol[i] | 0) < 0 || (sol[i] | 0) >= size) return false;
        if (!MDLevels.validateSolutionEntry(entry, size)) return false;
        entry._delivery_size = size;
        entry._delivery_rank = _get(entry, '_bank_rank', 1) | 0;
        return true;
    }

    // puzzle_deduplicator.gd:29-67 — mọi đề ship đều có bảng _pid_h/_pid_s (md_levels.py kiểm); nhánh tính sha256
    // (LevelData.compute_puzzle_id) không port: dự phòng bằng chuỗi chuẩn hoá vùng (vẫn duy nhất theo bàn).
    function _resolvePuzzleId(e, sz) {
        var h = String(_get(e, '_pid_h', '')), s = _get(e, '_pid_s', []);
        var src = String(_get(e, '_bank_source_main', _get(e, '_bank_source', '')));
        var t = src === 'lk_mod' ? 0 : _get(e, '_bank_transform', 0) | 0;
        if (h !== '' && s.length === TRANSFORM_COUNT && t >= 0 && t < TRANSFORM_COUNT) {
            return MDLevels.composePuzzleId(sz, h, s[t] | 0);
        }
        var ids = {}, n = 0, parts = [], rm = e.regionMap || [];
        for (var r = 0; r < rm.length; r++) for (var c = 0; c < rm[r].length; c++) {
            if (!_has(ids, rm[r][c])) ids[rm[r][c]] = n++;
            parts.push(ids[rm[r][c]]);
        }
        return sz + '_n' + parts.join(',');
    }

    function _inspect(e, lv) {                                                    // puzzle_deduplicator.gd:10-16
        var size = _get(e, '_delivery_size', _get(e, 'size', 0)) | 0;
        var pid = _resolvePuzzleId(e, size), prev = _findRecentPuzzle(pid);
        return { puzzle_id: pid, duplicate: !!prev && (_get(prev, 'level', -1) | 0) !== lv, previous: prev };
    }

    function _buildRetryParams(lv, e) {                                           // retry_puzzle_builder.gd:6-59
        var size = _get(e, '_delivery_size', _get(e, 'size', 0)) | 0, rank = _get(e, '_delivery_rank', 1) | 0;
        var regions = e.regionMap || [], sol = e.solution || [];
        var pf = MDLevels.prefillList(lv, regions, sol, size);       // PANDOKU: màn 1-5 thêm gấu cho dễ (MDLevels)
        // r1..r5_steps: số bước r1..r5 / steps không ship (chỉ bảng debug base_game_page.gd:8374-8379) -> 0
        return {
            bank_mode: true, bank_size: size, bank_rank: rank, bank_index: _get(e, '_bank_idx', 0),
            prebuilt_regions: _clone(regions), prebuilt_solution: sol.slice(), level_seed: _get(e, 'seed', 0),
            prefill_positions: pf, custom_color_map: _clone(_get(e, 'colorMap', [])),
            // SỬA LỖI: gốc không đưa patternRegions vào retry params (retry_puzzle_builder.gd:38-40, dòng 39 trống) dù
            // _setup_entry_bank đọc khoá này (game_page.gd:1741) -> màn SP chơi lại từ trang thua mất hoạ tiết.
            patternRegions: _clone(_get(e, 'patternRegions', [])),
            spRegion: _clone(_get(e, 'spRegion', [])), retry_level: lv,
            bank_source: _get(e, '_bank_source', 'regular'), bank_source_main: _get(e, '_bank_source_main', ''),
            bank_tier: _get(e, '_bank_tier', ''), rating: _get(e, 'rating', 0),
            is_elo_delivery: false, eloRating: -1, _elo_e: -1, _elo_k: -1, _elo_player_rating: -1,
            r1_steps: 0, r2_steps: 0, r3_steps: 0, r4_steps: 0, r5_steps: 0
        };
    }

    function _exceedsSingle(e, limit, sz) {                                       // nl_11709_strategy.gd:255-264
        if (limit < 0) return false;
        var src = String(_get(e, '_bank_source_main', _get(e, '_bank_source', '')));
        if (src === 'lk_mod' || src === 'sp' || src === 'lk') return false;
        var rm = e.regionMap || [];
        if (rm.length !== sz) return false;
        return MDLevels.countSingleRegions(rm, sz) > limit;
    }

    // ------------------------------------------------------------------ NL11709Strategy.select (nl_11709_strategy.gd:73-154)
    function _pickWeighted(weights) {                                             // level_selection_random.gd:42-53
        var total = 0, i, cum = 0;
        for (i = 0; i < weights.length; i++) total += weights[i];
        var r = _randiRange(0, total - 1);
        for (i = 0; i < weights.length; i++) {
            cum += weights[i];
            if (r < cum) return i;
        }
        return weights.length - 1;
    }

    function _applyStrategy(ctx) {                                                // :163-180
        if (ctx.level_num >= 51 && S.current_strategy < 2) S.current_strategy = 2;
        var s = _resolveStrategy(ctx.level_num, S.current_strategy, FIXED_R1_UPPER);
        if (ctx.level_num >= 51) s = Math.min(s, 4);
        else if (ctx.level_num >= 21) s = Math.min(s, 3);
        else s = Math.min(s, 2);
        if (s >= 3) s = 2 + _pickWeighted(s === 3 ? WEIGHTS_R3 : WEIGHTS_R4);   // :187-196 -> nl_11502_strategy.gd:150-154
        ctx.strategy = s;
        ctx.rank = _strategyToRank(s);
        ctx.tier = _strategyToTier(s);
    }

    function _dfeModifier(ctx) {                                                  // daily_first_easy_modifier.gd:11-21
        if (ctx.is_hard) return;
        if (!RT.daily_first_easy_available) return;
        if (ctx.strategy <= 1) return;
        ctx.strategy -= 1;
        _consumeDfe();
        RT.is_daily_first_easy_level = true;                                      // consume_daily_first_easy_and_mark
        ctx.rank = _strategyToRank(ctx.strategy);
        ctx.tier = _strategyToTier(ctx.strategy);
    }

    function _tierFallback(ctx) {                                                 // tier_fallback_modifier.gd:7-16
        if (ctx.is_hard || ctx.tier !== 'N') return;
        var sample = MDLevels.getLevelsByTier(ctx.sz, ctx.rank, 'N');
        if (!sample.length) sample = MDLevels.getLkStyleLevelsByTier(ctx.sz, ctx.rank, 'N');
        if (!sample.length) ctx.tier = '';
    }

    function _specialEntry(lv) {                                                  // special_provider.gd:31-52
        var spec = SPECIAL_LEVELS[lv], raw, e;
        if (spec[0] === 'sp') {
            raw = MDLevels.getSpLevel(spec[1]);
            if (!raw) return null;
            e = MDLevels.decode(raw);
            e._bank_source = 'sp';
            e._bank_idx = spec[1];
            e._bank_tier = '';
            e._bank_rank = _get(e, 'r', 1);
            return e;
        }
        raw = MDLevels.getLkLevel(spec[1]);
        if (!raw) return null;
        e = MDLevels.decode(raw);
        e._bank_source = 'lk';
        e._bank_idx = spec[1];
        e._bank_tier = '';
        e._bank_rank = _get(e, 'maxR', 1);
        return e;
    }

    function _rebuildPools(st) {                                                  // :362-365 — rebind cursor CŨ (khoá cũ)
        st.pools = _buildPools(st.ctx.sz, st.ctx.rank, st.ctx.tier, st.strict, st.isMain);
        st.pools.regular = _filterV113(st.pools.regular);
        st.cursor.rebind(st.pools);
    }

    function _switchPool(st, rank, tier) {                                        // :355-360
        st.ctx.rank = rank;
        st.ctx.tier = tier;
        _rebuildPools(st);
        st.cursor = _createCursor(st.ctx.level_num, st.ctx.sz, rank, tier, st.pools);
        st.outer = st.ctx.sz * st.ctx.sz * 12;
    }

    function _scanCurrentPool(st) {                                               // :225-249
        while (true) {
            var e = _pickAt(st.pools, st.cursor.pos(), st.ctx.rank, st.ctx.tier);
            if (!e) return null;
            // _dispersion_enabled luôn false ở 11709 (:113, :322) -> chỉ còn lọc thô vùng 1 ô
            if (!_exceedsSingle(e, st.coarse, st.ctx.sz)) return e;
            if (st.inner <= 1) return e;
            st.cursor.advance(e);
            st.inner -= 1;
        }
    }

    function _scanAfterSwitch(st) {                                               // :367-373
        st.outer = st.ctx.sz * st.ctx.sz * 12;
        st.inner = st.cursor.budget();
        var e = _scanCurrentPool(st);
        if (e) st.cursor.advance(e);
        return e;
    }

    function _maxAvailableRank(st) {                                              // :375-387 (không lọc v113)
        var top = 1;
        for (var r = 1; r <= MAX_RANK_PROBE; r++) {
            var p = _buildPools(st.ctx.sz, r, '', false, st.isMain);
            if (p.regular.length + p.lkstyle.length + p.gc.length + p.lk_mod.length > 0) top = r;
        }
        return top;
    }

    // :317-353 — 7 nấc nới: 1 tắt dispersion, 2 bỏ lọc thô, 3 bỏ lọc AB, 4 bỏ tier, 5 hạ rank, 6 nâng rank, 7 hết.
    // (Với kho ship, mọi pool chạm được đều có đề hợp lệ nên nấc 4-6 thực tế không tới.)
    function _relaxNext(st) {
        var r, found;
        while (st.phase < RELAX_PHASE_COUNT) {
            st.phase += 1;
            st.ctx.relax_phase = st.phase;
            if (st.phase === 1) st.disp = false;
            else if (st.phase === 2) st.coarse = -1;
            else if (st.phase === 3) st.ab = false;
            else if (st.phase === 4) _switchPool(st, st.ctx.rank, '');
            else if (st.phase === 5) {
                for (r = st.origRank - 1; r > 0; r--) {
                    _switchPool(st, r, '');
                    found = _scanAfterSwitch(st);
                    if (found) return found;
                }
                continue;
            } else if (st.phase === 6) {
                var maxR = _maxAvailableRank(st);
                for (r = st.origRank + 1; r <= maxR; r++) {
                    _switchPool(st, r, '');
                    found = _scanAfterSwitch(st);
                    if (found) return found;
                }
                continue;
            }
            st.outer = st.ctx.sz * st.ctx.sz * 12;
            st.inner = st.cursor.budget();
            found = _scanCurrentPool(st);
            if (found) {
                st.cursor.advance(found);
                return found;
            }
        }
        return null;
    }

    function _nextCandidate(st) {                                                 // :211-221
        if (st.outer <= 0) return _relaxNext(st);
        st.inner = st.cursor.budget();
        var e = _scanCurrentPool(st);
        if (!e) return _relaxNext(st);
        st.cursor.advance(e);
        return e;
    }

    function _select(lv) {
        var ctx = { level_num: lv, sz: getSize(lv), rank: 0, tier: '', is_hard: false, strategy: 0, relax_phase: 0 };
        RT.last_select = ctx;
        if (!ctx.sz) return { failed_reason: 'no_size' };
        ctx.is_hard = isHardLevel(lv);                                            // hard_level_modifier.gd:7-14
        if (ctx.is_hard) { ctx.rank = 5; ctx.tier = 'N'; }
        else _applyStrategy(ctx);                // rank_override chỉ có ở nhánh stale-endgame / cheat — tắt ở control
        _dfeModifier(ctx);
        _tierFallback(ctx);
        if (isSpecialLevel(lv)) {                                                 // :101-104 + _deliver_special :392-401
            var sp = _specialEntry(lv);
            if (sp) {
                ctx.source = sp._bank_source;
                _validateEntry(sp, lv);
                var dd = _inspect(sp, lv);
                ctx.status = dd.duplicate ? 'duplicate_fallback' : 'selected';
                return { entry: sp, puzzle_id: dd.puzzle_id, status: ctx.status };
            }
        }
        var st = {
            ctx: ctx, isMain: lv >= 51, strict: ctx.is_hard, pools: null, cursor: null, coarse: COARSE_SINGLE_LIMIT,
            disp: false, ab: true, outer: 0, inner: 0, dedup: 0, phase: 0, origRank: ctx.rank
        };
        st.pools = _buildPools(ctx.sz, ctx.rank, ctx.tier, st.strict, st.isMain);
        st.pools.regular = _filterV113(st.pools.regular);
        st.cursor = _createCursor(lv, ctx.sz, ctx.rank, ctx.tier, st.pools);
        st.outer = ctx.sz * ctx.sz * 12;
        st.inner = st.cursor.budget();
        while (true) {
            var e = _nextCandidate(st);
            if (!e) return {};
            if (!_validateEntry(e, lv)) {
                st.outer -= 1;
                if (st.strict) {
                    st.strict = false;
                    _rebuildPools(st);
                }
                continue;
            }
            if (st.ab && _exceedsSingle(e, AB_SINGLE_LIMIT, ctx.sz)) {
                st.outer -= 1;
                continue;
            }
            var d = _inspect(e, lv);
            if (d.duplicate) {
                if (st.dedup < Math.min(st.cursor.budget(), S.recent_puzzles.length + 1)) {   // :205-206
                    st.outer -= 1;
                    st.dedup += 1;
                    continue;
                }
                ctx.status = 'duplicate_fallback';
            } else ctx.status = 'selected';
            ctx.source = e._bank_source;
            return { entry: e, puzzle_id: d.puzzle_id, status: ctx.status };
        }
    }

    // LevelSelector.select (level_selector.gd:7-114): hỏng thì trả tiến độ bank về như trước
    function _levelSelect(lv) {
        var snap = [_clone(S.bank_progress), _clone(S.main_bank_progress), _clone(S.lkmod_progress)];
        var out = _select(lv);
        if (!out.entry) {
            S.bank_progress = snap[0];
            S.main_bank_progress = snap[1];
            S.lkmod_progress = snap[2];
            return null;
        }
        var e = out.entry, retry = _buildRetryParams(lv, e);
        retry._bank_pace_group = _get(e, '_bank_pace_group', 0);                 // pace_retry_augmenter.gd:16-18
        retry._bank_pace_score = _get(e, '_bank_pace_score', 0);
        e._puzzle_id = out.puzzle_id;
        e._prefill_positions = _clone(retry.prefill_positions);
        e._strategy_steps = [retry.r1_steps, retry.r2_steps, retry.r3_steps, retry.r4_steps, retry.r5_steps];
        _finalizeSelectedPuzzle(lv, out.puzzle_id, retry);
        return e;
    }

    // ------------------------------------------------------------------ cá vàng (golden_fish_gate.gd, golden_fish_selector.gd)
    function _insertSize(delivered, anchor) {                                     // golden_fish_gate.gd:261-270
        if (delivered <= 0) return INSERT_FIRST_SIZE;
        var phase = delivered - anchor;
        if (anchor <= 0) phase -= 1;
        if (phase < 0) phase = 0;
        return INSERT_SIZE_CYCLE[phase % INSERT_SIZE_CYCLE.length];
    }

    function _isUsedBit(key, idx) {                                               // game_state.gd:2432-2440
        if (idx < 0) return false;
        var bits = _get(S.onefish_used_bits, key, []), b = Math.floor(idx / 8);
        if (b >= bits.length) return false;
        return (bits[b] & (1 << (idx % 8))) !== 0;
    }
    function _countUsedBits(bits, count) {                                        // :2649-2656
        var used = 0;
        for (var i = 0; i < count; i++) {
            var b = Math.floor(i / 8);
            if (b < bits.length && (bits[b] & (1 << (i % 8))) !== 0) used++;
        }
        return used;
    }
    function _markOnefishUsed(key, idx, count) {                                  // :2623-2633 — dùng hết thì xoá + vòng + 1
        if (count <= 0 || idx < 0 || idx >= count) return;
        var need = Math.floor((count + 7) / 8), bits = _get(S.onefish_used_bits, key, []).slice();
        while (bits.length < need) bits.push(0);
        var b = Math.floor(idx / 8);
        bits[b] = bits[b] | (1 << (idx % 8));
        S.onefish_used_bits[key] = bits;
        if (_countUsedBits(bits, count) >= count) {
            S.onefish_used_bits[key] = [];
            S.onefish_cycle_rounds[key] = (_get(S.onefish_cycle_rounds, key, 0) | 0) + 1;
        }
    }
    function _nextOnefishSequentialDraw(sz, rank, count) {                       // :2420-2429
        if (count <= 0) return -1;
        var key = sz + '_' + rank, start = (_get(S.onefish_progress, key, 0) | 0) % count;
        for (var step = 0; step < count; step++) {
            var probe = (start + step) % count;
            if (!_isUsedBit(key, probe)) return probe;
        }
        return start;
    }
    function _noteOnefishPickGroup(group) {                                       // :2543-2551 (thứ tự xáo không dùng ở nhóm 1)
        if (group === S.onefish_shuffle_group) return;
        S.onefish_shuffle_group = group;
        S.onefish_pick_switch_anchor = S.golden_fish_insert_delivered;
    }
    function _commitOnefishDelivery(sz, rank, idx, count) {                       // :2719-2725
        var key = sz + '_' + rank;
        S.onefish_progress[key] = (_get(S.onefish_progress, key, 0) | 0) + 1;
        _markOnefishUsed(key, idx, count);
        S.golden_fish_insert_delivered += 1;
    }

    function _gfPick(sz, rank) {                                                  // golden_fish_selector.gd:187-233
        var levels = MDLevels.getOnefishLevels(sz, rank), count = levels.length;
        if (count <= 0) return null;
        var t = (_get(S.onefish_cycle_rounds, sz + '_' + rank, 0) | 0) % TRANSFORM_COUNT;
        var idx = _nextOnefishSequentialDraw(sz, rank, count);
        if (idx < 0) return null;
        var e = MDLevels.decode(levels[idx]);
        _transformEntry(e, t);
        return { entry: e, size: sz, rank: rank, bank_idx: idx + 1, transform: t, count: count };
    }

    function _gfPickWithFallback(sz, rank) {                                      // :112-136
        var p = _gfPick(sz, rank);
        if (p) return p;
        p = _gfPick(sz, rank === INSERT_RANK_MIN ? INSERT_RANK_MAX : INSERT_RANK_MIN);
        if (p) return p;
        var sizes = MDLevels.getOnefishSizes();          // chỉ ship rank 3/4 (rank 5 gốc chỉ tới được ở nhánh dự phòng này)
        for (var i = 0; i < sizes.length; i++) {
            if (sizes[i] === sz) continue;
            var ranks = MDLevels.getOnefishRanks(sizes[i]);
            for (var j = 0; j < ranks.length; j++) {
                p = _gfPick(sizes[i], ranks[j]);
                if (p) return p;
            }
        }
        return null;
    }

    function _goldenSelect(lv) {                                                  // :29-107
        _noteOnefishPickGroup(GOLDEN_GROUP);
        var delivered = S.golden_fish_insert_delivered;
        var rank = Math.max(INSERT_RANK_MIN, Math.min(INSERT_RANK_MAX, S.current_strategy));   // insert_rank (gate :192-193)
        var sz = _insertSize(delivered, S.onefish_pick_switch_anchor);
        var p = _gfPickWithFallback(sz, rank);
        RT.last_select = { level_num: lv, sz: sz, rank: rank, tier: '', is_hard: false, strategy: S.current_strategy, golden: true };
        if (!p) return null;
        var e = p.entry;
        e._bank_source = 'onefish';
        e._bank_source_main = '';
        e._bank_tier = '';
        e._bank_idx = p.bank_idx;
        e._bank_transform = p.transform;
        e.size = p.size;
        e._delivery_size = p.size;
        e._delivery_rank = p.rank;
        e._bank_rank = p.rank;
        var pid = _resolvePuzzleId(e, p.size), retry = _buildRetryParams(lv, e);
        e._puzzle_id = pid;
        e._prefill_positions = _clone(retry.prefill_positions);
        e._strategy_steps = [0, 0, 0, 0, 0];
        _commitOnefishDelivery(p.size, p.rank, p.bank_idx - 1, p.count);
        _finalizeSelectedPuzzle(lv, pid, retry);
        RT.last_select.sz = p.size;
        RT.last_select.rank = p.rank;
        RT.last_select.status = 'selected';
        RT.last_select.source = 'onefish';
        return e;
    }

    function _goldenSettled() {                                                   // game_state.gd:2768-2775
        S.golden_fish_pending = false;
        S.golden_fish_streak_count = 0;
    }

    function _advanceGoldenFishStreak(lv) {                                       // game_state.gd:2751-2762
        if (lv < INSERT_MODE_MIN_LEVEL) {
            S.golden_fish_streak_count = 0;
            S.golden_fish_pending = false;
            return;
        }
        var spawn = S.golden_fish_streak_count + 1 >= INSERT_INTERVAL;           // gate :354-355
        var nxt = S.golden_fish_streak_count + 1;
        S.golden_fish_streak_count = nxt >= INSERT_INTERVAL ? 0 : nxt;            // gate :342-346
        if (spawn) S.golden_fish_pending = true;
    }

    // ------------------------------------------------------------------ pre-cat (pre_cat_decider.gd + game_page.gd:4161-4351)
    function _hitScenarios(prevHard, curRank, struggle, demote) {                 // :36-45
        var s = [];
        if (prevHard && curRank >= 3) s.push(SCENE_HARD_NEXT);
        if (struggle) s.push(SCENE_CONSECUTIVE_FAIL);
        if (demote) s.push(SCENE_DEMOTE);
        return s;
    }

    // HintEngine.compute_cell_ranks trên bàn trống (:87-94) -> [{x, y, rank}] theo thứ tự chèn.
    // MDHint.computeCellRanks trả mảng {x, y, rank}; nhận cả dạng 2D ranks[r][c] (duyệt ô lời giải theo hàng).
    function _emptyBoardRanks(size, regions, sol2d) {
        if (typeof MDHint === 'undefined' || !MDHint.computeCellRanks) return [];
        var board = [], r, c;
        for (r = 0; r < size; r++) {
            var row = [];
            for (c = 0; c < size; c++) row.push(0);
            board.push(row);
        }
        var res = MDHint.computeCellRanks(board, size, regions, sol2d), out = [];
        if (!res) return out;
        if (res.length && Array.isArray(res[0])) {
            for (r = 0; r < size; r++) for (c = 0; c < size; c++) {
                if (sol2d[r][c] && res[r] && res[r][c] !== undefined) out.push({ x: r, y: c, rank: res[r][c] | 0 });
            }
            return out;
        }
        for (r = 0; r < res.length; r++) {
            var it = res[r];
            if (it && it.x !== undefined) out.push({ x: it.x | 0, y: it.y | 0, rank: it.rank | 0 });
            else if (it && it.r !== undefined) out.push({ x: it.r | 0, y: it.c | 0, rank: it.rank | 0 });
        }
        return out;
    }

    function _pickPrefillCell(size, regions, sol2d) {                            // :59-67 — ô rank >= 3, chọn đều
        var ranks = _emptyBoardRanks(size, regions, sol2d), cand = [];
        for (var i = 0; i < ranks.length; i++) if (ranks[i].rank >= 3) cand.push({ x: ranks[i].x, y: ranks[i].y });
        if (!cand.length) return { x: -1, y: -1 };
        return cand[_randiRange(0, cand.length - 1)];                            // randi() % n
    }

    function _decide(scenes, size, regions, sol2d) {                              // :119-136 (high_rank_mode tắt)
        var none = { pre_type: PRE_TYPE_NONE, position: { x: -1, y: -1 } };
        if (!scenes.length) return none;
        var pos = _pickPrefillCell(size, regions, sol2d);
        if (pos.x < 0) return none;
        return { pre_type: scenes.join('&'), position: pos };                     // scenes_to_pre_type (:48-54)
    }

    function _appendPreCatPrefill(res, pos) {                                     // game_page.gd:4330-4336
        if (pos.x < 0) return;
        res.pre_cat_position = { x: pos.x, y: pos.y };
        res.config.prefill_positions.push([pos.x, pos.y]);
    }

    function _resolvePreCat(res, pend) {                                          // game_page.gd:4161-4311
        res.pre_type = PRE_TYPE_NONE;
        res.pre_cat_position = { x: -1, y: -1 };
        if (_isGolden(res.kind)) return;              // pending đã bị tiêu ở _setup_entry_normal (game_page.gd:1950)
        var cfg = res.config, lv = cfg.level | 0;
        if (lv <= 0) return;
        // is_g4_pressure_level: chỉ nhóm thí nghiệm đặt (game_state.gd:2951-2956) -> bỏ
        var rs = _get(cfg, 'restore_state', {});
        if (!_isEmpty(rs)) {
            res.pre_type = String(_get(rs, 'pre_type', PRE_TYPE_NONE));
            return;
        }
        // debug_force_pre_cat (cheat) / is_server_rec_active: tắt ở control (:4202-4225)
        if (lv <= PRE_CAT_MIN_LEVEL) return;
        var lock = _getPreCatLock(lv);
        if (lock.locked) {
            res.pre_type = String(lock.pre_type);
            var lp = lock.position;
            if (lp.x >= 0) {
                var sol = res.puzzle.solution;
                var valid = lp.x < sol.length && lp.y < sol[lp.x].length && !!sol[lp.x][lp.y];
                if (!valid) {
                    var np = _pickPrefillCell(cfg.size | 0, res.puzzle.regions, sol);
                    if (np.x >= 0) {
                        lp = np;
                        _setPreCatLock(lv, res.pre_type, lp);
                    } else {
                        // SỬA LỖI: gốc (:4248-4266) vẫn nối ô khoá cũ — ô KHÔNG thuộc lời giải đề mới (vd DFE đổi đề
                        // dễ hơn, không còn ô rank >= 3) -> mèo đặt sẵn sai chỗ. Ở đây bỏ không đặt.
                        lp = { x: -1, y: -1 };
                    }
                }
            }
            _appendPreCatPrefill(res, lp);
            return;
        }
        // is_pre_cat_level_swap_active: tắt ở control (:4273-4280)
        var scenes = _hitScenarios(!!pend.hard, cfg.rank | 0, !!pend.struggle, !!pend.demote);
        if (!scenes.length) return;
        var d = _decide(scenes, cfg.size | 0, res.puzzle.regions, res.puzzle.solution);
        res.pre_type = d.pre_type;
        _appendPreCatPrefill(res, d.position);
        _setPreCatLock(lv, res.pre_type, d.position);
    }

    // ------------------------------------------------------------------ dựng _level_config
    function _resolveSpRegions(params) {                                          // game_page.gd:1867-1883
        var direct = _get(params, 'spRegion', _get(_get(params, 'bank_params', {}), 'spRegion', []));
        if (direct && direct.length) return _clone(direct);
        var src = _get(params, 'bank_source', ''), idx = _get(params, 'bank_index', 0) | 0, raw = null;
        if (src === 'sp') raw = MDLevels.getSpLevel(idx);
        else if (src === 'lk') raw = MDLevels.getLkLevel(idx);
        return raw && raw.spRegion ? raw.spRegion.slice() : [];
    }

    function _setupEntryBank(params, res) {                                       // game_page.gd:1703-1784
        var sz = _get(params, 'bank_size', 0) | 0, rank = _get(params, 'bank_rank', 0) | 0;
        var isElo = !!_get(params, 'is_elo_delivery', false), bp = _get(params, 'bank_params', {});
        var retryLv = _get(params, 'retry_level', 0) | 0;
        res.config = {
            level: retryLv, size: sz, rank: rank, seed: _get(params, 'level_seed', 0), prefill_count: 0,
            prefill_positions: _clone(_get(params, 'prefill_positions', [])), bank_idx: _get(params, 'bank_index', 0),
            bank_params: _clone(params), bank_source: _get(params, 'bank_source', ''),
            bank_source_main: _get(params, 'bank_source_main', ''), bank_tier: _get(params, 'bank_tier', ''),
            rating: _get(params, 'rating', 0), is_elo_delivery: isElo,
            eloRating: isElo ? _get(params, 'eloRating', -1) : -1, _elo_e: isElo ? _get(params, '_elo_e', -1) : -1,
            _elo_k: isElo ? _get(params, '_elo_k', -1) : -1,
            _elo_player_rating: isElo ? _get(params, '_elo_player_rating', -1) : -1,
            restore_state: _clone(_get(params, 'restore_state', {})),
            patternRegions: _clone(_get(params, 'patternRegions', _get(bp, 'patternRegions', []))),
            spRegion: _resolveSpRegions(params), kind: res.kind,
            pace_group: _get(params, '_bank_pace_group', 0), pace_score: _get(params, '_bank_pace_score', 0)
        };
        res.puzzle = MDLevels.toPuzzle(_get(params, 'prebuilt_regions', []), _get(params, 'prebuilt_solution', []), sz);
        res.strategy_steps = [_get(params, 'r1_steps', 0), _get(params, 'r2_steps', 0), _get(params, 'r3_steps', 0),
            _get(params, 'r4_steps', 0), _get(params, 'r5_steps', 0)];
        return true;
    }

    function _setupEntryNormal(params, res, pend) {                               // game_page.gd:1941-2068
        var lv = Math.max(1, _get(params, 'level_index', 1) | 0), e = null, k;
        var p = _consumePreCatPending();
        for (k in p) pend[k] = p[k];
        if (res.kind === KIND.GOLDEN_FISH_INSERT) {                               // _select_entry_for_level (:1928-1938)
            e = _goldenSelect(lv);
            if (!e) {
                res.kind = KIND.MAIN;
                _goldenSettled();
            }
        }
        if (!e) e = _levelSelect(lv);
        if (!e) return false;
        var sz = _get(e, 'size', 0) | 0;
        if (!sz) sz = getSize(lv);
        var pf = _get(e, '_prefill_positions', []);
        res.config = {
            level: lv, size: sz, rank: _get(e, '_delivery_rank', _get(e, '_bank_rank', 1)) | 0, seed: _get(e, 'seed', 0),
            prefill_count: pf.length ? 1 : 0, prefill_positions: _clone(pf),
            bank_source: _get(e, '_bank_source', 'regular'), bank_source_main: _get(e, '_bank_source_main', ''),
            bank_idx: _get(e, '_bank_idx', 0), bank_tier: _get(e, '_bank_tier', ''), bank_transform: _get(e, '_bank_transform', 0),
            rating: _get(e, 'rating', 0), is_elo_delivery: false, eloRating: -1, _elo_e: -1, _elo_k: -1, _elo_player_rating: -1,
            custom_color_map: _clone(_get(e, 'colorMap', [])), patternRegions: _clone(_get(e, 'patternRegions', [])),
            spRegion: _clone(_get(e, 'spRegion', [])), kind: res.kind,
            _rec_qid: '', _rec_decision_id: '', _rec_slot_index: -1, _rec_rhythm_state: '', _rec_selection_status: '',
            _rec_fallback_reason: '', _rec_intended_optimal_qid: '', _rec_is_explore: false,
            pace_group: _get(e, '_bank_pace_group', 0), pace_score: _get(e, '_bank_pace_score', 0),
            pre_cat_swap_type: _get(e, '_pre_cat_swap_type', PRE_TYPE_NONE)
        };
        res.puzzle = MDLevels.toPuzzle(e.regionMap || [], e.solution || [], sz);
        res.strategy_steps = (_get(e, '_strategy_steps', [0, 0, 0, 0, 0])).slice();
        res.puzzle_id = String(_get(e, '_puzzle_id', ''));
        if (!res.puzzle_id) return false;
        RT.current_level_dirty = false;                                           // :2065
        return true;
    }

    function colorMapFor(cfg, regions) {                                          // game_page.gd:4426-4438
        var bp = _get(cfg, 'bank_params', {}), sz = _get(cfg, 'size', 0) | 0;
        var raw = _get(cfg, 'custom_color_map', _get(bp, 'custom_color_map', []));
        var out = [], i;
        if (raw && raw.length === sz) {
            for (i = 0; i < raw.length; i++) out.push(raw[i] | 0);
            return out;
        }
        // GIỮ ĐÚNG GỐC: khoá đọc là "_bank_transform" nhưng config lưu "bank_transform" (:1990) và retry params không có
        // -> seed luôn 0 với màn thường / cá vàng (màu theo compute_color_map, không theo biến hình).
        var seed = _get(cfg, '_bank_transform', _get(bp, '_bank_transform', 0)) | 0;
        return MDLevels.computeColorMapWithSeed(sz, regions, seed);
    }

    // ------------------------------------------------------------------ endgame snapshot (game_page.gd:2230-2535)
    function _validateSnapshot(snap) {                                            // :2476-2503
        if ((_get(snap, 'version', 0) | 0) !== ENDGAME_SNAPSHOT_VERSION) return false;
        var req = ['size', 'r', 'id', 'regionMap', 'solution', 'level', 'lives', 'placed_cats', 'marks', 'errors'];
        for (var i = 0; i < req.length; i++) if (!_has(snap, req[i])) return false;
        var sz = snap.size | 0;
        if (sz <= 0) return false;
        var rm = snap.regionMap;
        if (!Array.isArray(rm) || rm.length !== sz) return false;
        for (i = 0; i < rm.length; i++) if (!Array.isArray(rm[i]) || rm[i].length !== sz) return false;
        return Array.isArray(snap.solution) && snap.solution.length === sz;
    }

    function _snapshotDataOk(snap, sz) {                                          // :2508-2519
        var sol = snap.solution, r, c, i;
        for (r = 0; r < sz; r++) {
            c = sol[r] | 0;
            if (c < 0 || c >= sz) return false;
        }
        var cats = _get(snap, 'placed_cats', []);
        for (i = 0; i < cats.length; i++) {
            r = cats[i][0] | 0;
            c = cats[i][1] | 0;
            if (r < 0 || r >= sz || c < 0 || c >= sz || (sol[r] | 0) !== c) return false;
        }
        return true;
    }

    function _snapshotBoard(snap, sz) {                                           // :2523-2535 (chỉ mèo)
        var board = [], r, c, i, cats = _get(snap, 'placed_cats', []);
        for (r = 0; r < sz; r++) {
            var row = [];
            for (c = 0; c < sz; c++) row.push(0);
            board.push(row);
        }
        for (i = 0; i < cats.length; i++) {
            r = cats[i][0] | 0;
            c = cats[i][1] | 0;
            if (r >= 0 && r < sz && c >= 0 && c < sz) board[r][c] = 1;
        }
        return board;
    }

    function _hasUserProgress(snap, level) {                                      // :2444-2472
        if (_isEmpty(snap)) return false;
        if ((_get(snap, 'level', 0) | 0) !== level) return false;
        if ((_get(snap, 'lives', 0) | 0) <= 0) return false;
        var pp = _get(snap, 'prefill_positions', []), i;
        if (pp.length) {
            var sol = _get(snap, 'solution', []);
            if (sol.length) {
                var allValid = true;
                for (i = 0; i < pp.length; i++) {
                    var r = pp[i][0] | 0, c = pp[i][1] | 0;
                    if (!(r >= 0 && r < sol.length && (sol[r] | 0) === c)) { allValid = false; break; }
                }
                if (allValid) return true;
            }
        }
        var uc = _get(snap, 'placed_cats', []).length - pp.length;
        return uc > 0 || _get(snap, 'marks', []).length > 0 || _get(snap, 'errors', []).length > 0;
    }

    // SỬA LỖI: snapshot gốc không lưu custom_color_map / patternRegions (:4848-4972, :2357-2426) nên màn SP khôi phục
    // sau khi tắt app mất bảng màu thiết kế. Lấy lại từ kho SP theo id (= bank_idx, 1-based) như _resolve_sp_regions.
    function _spExtras(params) {
        if (_get(params, 'bank_source', '') !== 'sp') return;
        var raw = MDLevels.getSpLevel(_get(params, 'bank_index', 0) | 0);
        if (!raw) return;
        if (raw.colorMap) params.custom_color_map = raw.colorMap.slice();
        if (raw.patternRegions) params.patternRegions = raw.patternRegions.slice();
    }

    function _tryConsumeSnapshot(params, snap, out) {
        var lv = _get(params, 'level_index', 0) | 0;
        if (lv <= 0 || _get(params, 'bank_mode', false)) return null;
        if (_isEmpty(snap)) return null;                     // normal_endgame_save bật ở control (:2238-2241)
        if (!_validateSnapshot(snap)) { out.clear_snapshot = true; return null; }
        var sl = snap.level | 0;
        if (sl !== S.current_level || sl !== lv) { out.clear_snapshot = true; return null; }
        var lives = snap.lives | 0, sz = snap.size | 0;
        if (lives <= 0) { out.clear_snapshot = true; return null; }
        if (!_snapshotDataOk(snap, sz)) { out.clear_snapshot = true; return null; }
        if (MDLevels.isComplete(_snapshotBoard(snap, sz), sz, snap.regionMap)) {  // :2272-2298 — đã đủ mèo: tính thắng
            var sk = _get(snap, 'kind', KIND.MAIN) | 0;
            if (sk !== KIND.GOLDEN_FISH_INSERT) {                                  // PANDOKU: lịch sử chơi lại
                _histPut(sl, _histRefFor({ size: sz, regions: snap.regionMap, sol: snap.solution,
                    src: _get(snap, 'bank_source', ''), rank: snap.r | 0 }));
            }
            _levelWon(sl, sk);
            if (_isGolden(sk)) _goldenSettled();
            out.clear_snapshot = true;
            out.auto_won.push({ level: sl, kind: sk });
            return _show({ level_index: S.current_level }, null, out);
        }
        // StaleEndgameGate tắt ở control (:2306-2350) -> phục hồi ván dở
        var rp = {
            bank_mode: true, bank_size: sz, bank_rank: snap.r | 0, bank_index: snap.id | 0, bank_total: 1,
            prebuilt_regions: _clone(snap.regionMap), prebuilt_solution: _clone(snap.solution),
            level_seed: _get(snap, 'seed', snap.id), prefill_positions: _clone(_get(snap, 'prefill_positions', [])),
            bank_source: _get(snap, 'bank_source', ''), bank_source_main: _get(snap, 'bank_source_main', ''),
            bank_tier: _get(snap, 'bank_tier', ''), is_elo_delivery: !!_get(snap, 'is_elo_delivery', false),
            eloRating: _get(snap, 'eloRating', -1), _elo_e: _get(snap, '_elo_e', -1), _elo_k: _get(snap, '_elo_k', -1),
            _elo_player_rating: _get(snap, '_elo_player_rating', -1), spRegion: _clone(_get(snap, 'spRegion', [])),
            retry_level: sl,
            restore_state: {
                placed_cats: _clone(_get(snap, 'placed_cats', [])), marks: _clone(_get(snap, 'marks', [])),
                errors: _clone(_get(snap, 'errors', [])), pre_type: String(_get(snap, 'pre_type', PRE_TYPE_NONE))
            },
            restore_lives: lives, restore_kind: _get(snap, 'kind', KIND.MAIN) | 0, endgame_restore: true
        };
        _spExtras(rp);
        RT.current_level_dirty = false;                                           // :2427
        return _show(rp, snap, out);                  // snapshot vẫn còn lưu trong ván phục hồi
    }

    // ------------------------------------------------------------------ on_show (game_page.gd:1131-1420)
    function _show(params, snap, out) {
        var kind = resolveKind(_get(params, 'level_index', _get(params, 'retry_level', 0)) | 0);   // :1182-1185
        if (_has(params, 'restore_kind')) kind = params.restore_kind | 0;                         // :1195-1196
        var skip = _isGolden(kind);          // _stale_new_easier / StaleEndgameGate tắt (:1223-1225)
        if (!skip) _evaluateDfe(snap);
        // is_onefish_dfld_fix: tắt ở control (:1242-1247)
        var lv = _get(params, 'level_index', 0) | 0, normal = lv > 0 && !_get(params, 'bank_mode', false);
        if (!skip && normal && RT.daily_first_easy_available) {                   // :1249-1270
            if (isHardLevel(lv) || isSpecialLevel(lv)) _consumeDfe();
            else if (_hasUserProgress(snap, lv)) _consumeDfe();
            else {
                if (!_isEmpty(snap)) { snap = null; out.clear_snapshot = true; }
                if (!_isEmpty(getRetryPuzzle(lv))) _clearRetryPuzzle();
            }
        }
        if (!skip && !RT.daily_first_easy_available) _advanceDfeDate();          // :1274-1275
        var consumed = _tryConsumeSnapshot(params, snap, out);                    // :1278-1279
        if (consumed) return consumed;
        if (normal) {                                                             // :1282-1303 — retry đang giữ cho màn này
            var cached = getRetryPuzzle(lv);
            if (!_isEmpty(cached)) {
                RT.current_level_dirty = false;
                return _show(_clone(cached), snap, out);
            }
        }
        var res = {
            mode: 'new', config: null, puzzle: null, color_map: [], kind: kind, is_hard: false,
            pre_type: PRE_TYPE_NONE, pre_cat_position: { x: -1, y: -1 }, lives: 0, puzzle_id: '',
            strategy_steps: [0, 0, 0, 0, 0], daily_first_easy: false
        };
        var pend = {};
        if (_get(params, 'bank_mode', false)) {
            res.mode = _isEmpty(_get(params, 'restore_state', {})) ? 'retry' : 'restore';
            _setupEntryBank(params, res);
        } else if (!_setupEntryNormal(params, res, pend)) {
            res.mode = 'fail';
            res.config = null;
            return res;
        }
        _resolvePreCat(res, pend);                                                // :1343
        if (!_isGolden(res.kind) && RT.daily_first_easy_available) _consumeDfe(); // :1373-1375
        var cap = _isGolden(res.kind) ? 1 : LIFE_CAP;                             // :1394-1405
        res.config.life_cap = cap;
        res.lives = _has(params, 'restore_lives') ? Math.max(0, Math.min(cap, params.restore_lives | 0)) : cap;   // :1425-1426
        res.color_map = colorMapFor(res.config, res.puzzle.regions);
        res.is_hard = (res.config.level | 0) > 0 && isHardLevel(res.config.level | 0);   // _apply_difficulty_level_text (:399-401)
        res.daily_first_easy = RT.is_daily_first_easy_level;
        return res;
    }

    function _run(params, snap) {
        var out = { clear_snapshot: false, auto_won: [] };
        var res = _show(params, _isEmpty(snap) ? null : snap, out);
        res.clear_snapshot = out.clear_snapshot;
        res.auto_won = out.auto_won;
        if (res.config && res.puzzle && (res.config.level | 0) > 0) {            // PANDOKU: nhớ đề giao để ghi lúc thắng
            RT.delivered = {
                level: res.config.level | 0, size: res.config.size | 0, regions: _clone(res.puzzle.regions),
                sol: MDLevels.solution1d(res.puzzle.solution, -1), src: _get(res.config, 'bank_source', ''),
                rank: _get(res.config, 'rank', 0) | 0
            };
        }
        return res;
    }

    function startLevel(level, snapshot) { return _run({ level_index: level | 0 }, snapshot); }

    function retryLevel(level, snapshot) {                                        // game_fail_page.gd:916-929
        var rp = getRetryPuzzle(level | 0);
        return _run(_isEmpty(rp) ? { level_index: level | 0 } : _clone(rp), snapshot);
    }

    function restartLevel(prev) {                                                 // game_page.gd:3168-3239
        var cfg = prev.config, lv = _get(cfg, 'level', 0) | 0;
        if (_get(cfg, 'replay', false)) return replayLevel(lv);                  // PANDOKU: lượt chơi lại không đụng DDA
        if (lv > 0) _levelFailed(lv, _get(cfg, 'kind', KIND.MAIN) | 0);          // LevelOps.confirm_level_failed_main
        if (lv <= 0) return null;
        var pp = [], src = _get(cfg, 'prefill_positions', []), pc = prev.pre_cat_position || { x: -1, y: -1 }, i;
        for (i = 0; i < src.length; i++) {                                        // _prefill_positions_without_pre_cat (:4342-4351)
            if (pc.x >= 0 && (src[i][0] | 0) === pc.x && (src[i][1] | 0) === pc.y) continue;
            pp.push(_clone(src[i]));
        }
        var steps = prev.strategy_steps || [0, 0, 0, 0, 0];
        var params = {
            bank_mode: true, bank_size: _get(cfg, 'size', 4), bank_rank: _get(cfg, 'rank', 1), bank_index: _get(cfg, 'bank_idx', 0),
            prebuilt_regions: _clone(prev.puzzle.regions), prebuilt_solution: MDLevels.solution1d(prev.puzzle.solution, 0),
            level_seed: _get(cfg, 'seed', 0), prefill_positions: pp,
            // SỬA LỖI: gốc lấy _level_config.custom_color_map — config dựng từ bank (lần chơi lại thứ 2 trở đi) không có
            // khoá này nên màn SP mất bảng màu; lấy thêm bank_params.custom_color_map.
            custom_color_map: _clone(_get(cfg, 'custom_color_map', _get(_get(cfg, 'bank_params', {}), 'custom_color_map', []))),
            patternRegions: _clone(_get(cfg, 'patternRegions', [])), spRegion: _clone(_get(cfg, 'spRegion', [])),
            retry_level: lv, bank_source: _get(cfg, 'bank_source', ''), bank_source_main: _get(cfg, 'bank_source_main', ''),
            bank_tier: _get(cfg, 'bank_tier', ''), is_elo_delivery: !!_get(cfg, 'is_elo_delivery', false),
            eloRating: _get(cfg, 'eloRating', -1), _elo_e: _get(cfg, '_elo_e', -1), _elo_k: _get(cfg, '_elo_k', -1),
            _elo_player_rating: _get(cfg, '_elo_player_rating', -1),
            r1_steps: steps[0], r2_steps: steps[1], r3_steps: steps[2], r4_steps: steps[3], r5_steps: steps[4]
        };
        var res = _run(params, null);
        res.clear_snapshot = true;
        return res;
    }

    // phần chọn đề của _build_endgame_snapshot (game_page.gd:4816-4898); người gọi thêm lives / placed_cats / marks /
    // errors / score... rồi lưu như endgame snapshot
    function snapshotBase(res) {
        var cfg = res.config;
        return {
            version: ENDGAME_SNAPSHOT_VERSION, size: cfg.size, r: _get(cfg, 'rank', 0), id: _get(cfg, 'bank_idx', _get(cfg, 'level', 0)),
            seed: _get(cfg, 'seed', 0), regionMap: _clone(res.puzzle.regions), solution: MDLevels.solution1d(res.puzzle.solution, -1),
            level: _get(cfg, 'level', 0) | 0, bank_source: _get(cfg, 'bank_source', ''), bank_source_main: _get(cfg, 'bank_source_main', ''),
            bank_tier: _get(cfg, 'bank_tier', ''), prefill_positions: _clone(_get(cfg, 'prefill_positions', [])),
            is_elo_delivery: false, eloRating: -1, _elo_e: -1, _elo_k: -1, _elo_player_rating: -1,
            spRegion: _clone(_get(cfg, 'spRegion', [])), kind: res.kind,
            diffi: isHardLevel(S.current_level) ? 1 : 0,                          // _get_diffi (base_game_page.gd:8228-8232)
            pre_type: res.pre_type
        };
    }

    // ------------------------------------------------------------------ sự kiện (game_state.gd:3745-4088)
    function _levelWon(lv, kind) {
        var golden = _isGolden(kind), occupies = kind !== KIND.GOLDEN_FISH_INSERT;   // level_kind.gd:41-42
        if (occupies && lv + 1 > S.current_level) S.current_level = lv + 1;     // :3765-3768
        var before = S.current_strategy;
        S.pre_cat_pending_struggle = !golden &&                                    // :3777-3779
            ((S.pre_cat_fail_lv === lv && S.pre_cat_fail_count >= 2) || S.pre_cat_revived_this_level);
        if (occupies) {                                                            // :3796-3805
            S.pre_cat_fail_count = 0;
            S.pre_cat_fail_lv = 0;
            S.pre_cat_revived_this_level = false;
            S.pre_cat_lock_lv = 0;
            S.pre_cat_lock_pre_type = PRE_TYPE_NONE;
            S.pre_cat_lock_pos = { x: -1, y: -1 };
            S.pre_cat_fx_played_lv = 0;
        }
        S.pre_cat_pending_hard = !golden && isHardLevel(lv);                      // :3814-3815 (super hard tắt)
        if (!golden && lv >= STRATEGY_ENGAGEMENT_MIN_LEVEL) {                     // :3823-3900 (DDA)
            var maxS = lv >= 201 ? 6 : (lv >= 101 ? 5 : (lv >= 51 ? 4 : (lv >= 21 ? 3 : 2)));
            var winTh = lv >= 51 ? 1 : 2;       // nhóm LOWER_PROMOTE_THRESHOLD_15_50 không phải control (:3836-3841)
            var minS = lv >= 101 ? 2 : 1;
            var clean = !RT.current_level_dirty;   // _tool_no_demote_counts_as_clean_win: false ở control (:3947-3959)
            if (clean) {                           // cổng full HP (G5) không phải control (:3853-3857)
                S.consecutive_clean_wins += 1;
                if (S.consecutive_clean_wins >= winTh && S.current_strategy < maxS) {
                    S.current_strategy += 1;
                    S.consecutive_clean_wins = 0;
                }
            } else S.consecutive_clean_wins = 0;
            var failTh = lv >= 21 ? 2 : 1;                                         // :3870-3875
            if (S.consecutive_fails >= failTh && S.current_strategy > minS && !RT.demoted_this_level) {
                S.current_strategy -= 1;
                RT.demoted_this_level = true;
            }
            S.consecutive_fails = 0;
            if (lv >= 21) {                                                        // :3878-3894
                if (RT.current_level_retried) {
                    if (S.current_strategy === S.retry_tracking_strategy) {
                        S.consecutive_retry_levels += 1;
                        // GIỮ ĐÚNG GỐC: nhánh này không bật _demoted_this_level (:3883-3886) nên có thể hạ thêm ở dưới
                        if (S.consecutive_retry_levels >= 2 && S.current_strategy > minS && !RT.demoted_this_level) {
                            S.current_strategy -= 1;
                            S.consecutive_retry_levels = 0;
                            S.retry_tracking_strategy = 0;
                        }
                    } else {
                        S.consecutive_retry_levels = 1;
                        S.retry_tracking_strategy = S.current_strategy;
                    }
                } else {
                    S.consecutive_retry_levels = 0;
                    S.retry_tracking_strategy = 0;
                }
            }
            _ddaDemoteOnWon(lv, minS);
            // _dispatch_normal_level_settlement: NL11709 không ghi đè on_level_won_settlement (:4112-4132)
        }
        S.last_level_clean_win = !RT.current_level_dirty;                         // :3906-3917
        RT.current_level_retried = false;
        RT.current_level_dirty = false;
        RT.dda_tool_or_revive_used = false;
        RT.dda_revive_used = false;
        RT.is_daily_first_easy_level = false;
        RT.demoted_this_level = false;
        S.retry_puzzle_level = 0;
        S.retry_puzzle_params = {};
        if (S.current_strategy < before) S.pre_cat_pending_demote = true;         // :3932-3933
        if (!golden) _advanceGoldenFishStreak(lv);                                // :3938-3939
    }

    function _ddaDemoteOnWon(lv, minS) {                                          // :4055-4088
        if (RT.is_daily_first_easy_level) return;
        var triggered = RT.current_level_retried || RT.dda_revive_used;
        var next = lv + 1, nextSkip = isHardLevel(next) || isSpecialLevel(next);
        if (RT.dda_pending_demote && !RT.demoted_this_level) {
            S.current_strategy = Math.max(minS, S.current_strategy - 1);
            RT.dda_pending_demote = false;
            RT.demoted_this_level = true;
        }
        if (triggered && !RT.demoted_this_level) {
            if (nextSkip) RT.dda_pending_demote = true;
            else {
                S.current_strategy = Math.max(minS, S.current_strategy - 1);
                RT.demoted_this_level = true;
            }
        }
    }

    function _levelFailed(lv, kind) {                                             // :3998-4048
        var golden = _isGolden(kind);
        // is_onefish_state_fix: false ở control -> thua màn cá vàng vẫn ghi vào cờ main (:4012-4020)
        RT.current_level_retried = true;
        S.last_level_clean_win = false;
        RT.current_level_dirty = true;
        if (!golden) {
            if (lv !== S.pre_cat_fail_lv) {
                S.pre_cat_fail_lv = lv;
                S.pre_cat_fail_count = 0;
                S.pre_cat_revived_this_level = false;
            }
            S.pre_cat_fail_count += 1;
        }
        if (!golden && lv >= STRATEGY_ENGAGEMENT_MIN_LEVEL) {
            S.consecutive_clean_wins = 0;
            S.consecutive_fails += 1;
        }
    }

    // thắng màn main / cá vàng (gọi một lần lúc ván xong, game_page.gd:3775-3831). SỬA LỖI: nhánh mouse hoàn tất sớm
    // (:3775-3778) gọi on_level_won mà quên on_golden_fish_settled -> pending còn, màn sau lại ra cá vàng. Ở đây luôn settle.
    function onLevelWon(level, kind) {
        kind = kind === undefined ? KIND.MAIN : kind | 0;
        if ((level | 0) <= 0) return;
        if (kind !== KIND.GOLDEN_FISH_INSERT) _histRecordWon(level | 0);         // PANDOKU: trước _levelWon (xoá retry)
        _levelWon(level | 0, kind);
        if (_isGolden(kind)) _goldenSettled();
    }

    // thua (hết mạng) màn main / cá vàng — trước khi hiện trang thua / đếm ngược hồi sinh (game_page.gd:3521-3524)
    function onLevelFailed(level, kind) {
        if ((level | 0) <= 0) return;
        _levelFailed(level | 0, kind === undefined ? KIND.MAIN : kind | 0);
    }

    // hồi sinh (game_page.gd:3646-3664)
    function onRevive() {
        RT.dda_tool_or_revive_used = true;
        RT.dda_revive_used = true;
        S.pre_cat_revived_this_level = true;
    }

    // dùng đạo cụ (main + daily, base_game_page.gd): 'mouse' :1173-1176, 'draft' :2115-2125, 'locate' :4075-4078 — chỉ gọi khi
    // tiêu thành công; 'hint' :8028-8033 — gọi mỗi lần hiện gợi ý, consumed = có tốn vật phẩm.
    function onToolUsed(tool, consumed) {
        if (tool === 'hint') {
            RT.current_level_dirty = true;
            if (consumed) RT.dda_tool_or_revive_used = true;
            return;
        }
        if (consumed === false) return;
        RT.current_level_dirty = true;
        RT.dda_tool_or_revive_used = true;
    }

    function onBackExit(level) { if ((level | 0) > 0) RT.current_level_dirty = true; }   // game_page.gd:3160-3162

    // bỏ qua cá vàng: trang thua -> onGoldenFishSkipped(getCurrentLevel()) (game_fail_page.gd:983); trang thắng ->
    // onGoldenFishSkipped(level + 1) (game_win_page.gd:1375-1378); rồi startLevel(getCurrentLevel()). Người gọi xoá
    // endgame snapshot nếu kind của nó là cá vàng (clear_golden_fish_endgame_snapshot, game_state.gd:2887-2894).
    function onGoldenFishSkipped(level) {                                         // game_state.gd:2795-2803
        S.golden_fish_pending = false;
        S.golden_fish_streak_count = 0;
        if (!_isEmpty(getRetryPuzzle(level | 0))) _clearRetryPuzzle();
    }

    // ------------------------------------------------------------------ daily (daily_*.gd)
    function _jdn(y, m, d) {                                                      // daily_game_page.gd:1168-1172
        var a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
        return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) +
            Math.floor(yy / 400) - 32045;
    }

    function dayOffset() {
        var d = new Date(_nowFn());
        return Math.max(0, _jdn(d.getFullYear(), d.getMonth() + 1, d.getDate()) - _jdn(DAILY_BASE[0], DAILY_BASE[1], DAILY_BASE[2]));
    }

    function dailyConfig() {                                                      // daily_game_page.gd:97-273, :358-359
        var start = _todayStr(), off = dayOffset(), lv = S.current_level, pool, sz, rank, tier = 'N';
        if (lv <= 100) { pool = MDLevels.getLevels(10, 3); sz = 10; rank = 3; }
        else if (lv <= 200) { pool = MDLevels.getLevels(10, 4); sz = 10; rank = 4; }
        else { pool = MDLevels.getLkStyleLevelsByTier(12, 4, 'N'); sz = 12; rank = 4; }
        if (!pool.length) return null;
        var n = pool.length, total = n * TRANSFORM_COUNT, v = off % total, t = Math.floor(v / n), ei = v % n;
        var attempts = 0, e = null;
        while (attempts < total) {
            e = MDLevels.decode(pool[ei]);
            _transformEntry(e, t);
            if (MDLevels.validateSolutionEntry(e, sz)) break;
            v = (v + 1) % total;                                                  // đề hỏng: sang ô ảo kế tiếp
            t = Math.floor(v / n);
            ei = v % n;
            attempts++;
        }
        var cfg = {
            size: sz, rank: rank, tier: tier, is_daily: true, seed: 0, daily_index: v, daily_transform: t,
            bank_source: lv > 200 ? 'lkstyle' : 'regular', bank_idx: ei + 1, bank_transform: t,
            prefill_count: 0, prefill_positions: [], rating: 0
        };
        var puzzle = MDLevels.toPuzzle(e.regionMap, e.solution, sz);
        return {
            config: cfg, puzzle: puzzle, color_map: MDLevels.computeColorMapWithSeed(sz, puzzle.regions, t),
            lives: 3, start_date: start, day_offset: off
        };
    }

    function _normCdf(x) {                                                        // daily_stats.gd:5-9
        var t = 1 / (1 + 0.2316419 * Math.abs(x));
        var poly = t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
        var cdf = 1 - (1 / Math.sqrt(2 * Math.PI)) * Math.exp(-x * x / 2) * poly;
        return x >= 0 ? cdf : 1 - cdf;
    }
    function _snapped(v, step) { return Math.floor(v / step + 0.5) * step; }     // snappedf của Godot

    function beatPercent(elapsedSec, rank, sz) {                                  // daily_stats.gd:83-112 (anchor curve tắt)
        if (elapsedSec <= 0) return 99;
        var mu = 6.7747, sigma = 1.4422;
        if (sz === 10 && rank === 3) { mu = 6.6884; sigma = 1.6383; }
        else if (sz === 10 && rank === 4) { mu = 6.7747; sigma = 1.4422; }
        else if (sz === 10 && rank === 5) { mu = 6.7783; sigma = 1.3357; }
        else if (sz === 12 && rank === 3) { mu = 6.7747; sigma = 1.4422; }
        else if (sz === 12 && rank === 4) { mu = 6.7783; sigma = 1.3357; }
        else if (sz === 12 && rank === 5) { mu = 7.1134; sigma = 1.3881; }
        var z = (Math.log(elapsedSec) - mu) / sigma;
        var p = _snapped((1 - _normCdf(z)) * 100, 0.1);
        return Math.max(49, Math.min(99, p));
    }

    function onDailyWon(dres, elapsedSec) {                                       // daily_game_page.gd:838-884
        var cfg = dres.config, e = Math.max(0, elapsedSec | 0);
        var beat = beatPercent(e, _get(cfg, 'rank', 4) | 0, _get(cfg, 'size', 12) | 0);
        cfg.elapsed_sec = e;
        cfg.beat_percent = beat;
        var date = dres.start_date;                                               // game_state.gd:1558-1573
        if (S.daily_completed_date === date && e >= S.daily_elapsed_sec) return beat;   // chơi lại cùng ngày không nhanh hơn
        S.daily_completed_date = date;
        S.daily_elapsed_sec = e;
        S.daily_beat_percent = beat;
        if (beat > S.daily_best_beat_percent) S.daily_best_beat_percent = beat;
        return beat;
    }

    function dailyEntryState() {                                                  // daily_entry_state.gd:35-43
        if (S.current_level < DAILY_UNLOCK_LEVEL) return DAILY.LOCKED;
        var today = _todayStr();
        if (today < S.max_daily_date) return DAILY.DONE;
        if (S.daily_completed_date === today) return DAILY.REPLAY;
        return DAILY.NORMAL;
    }

    // daily_entry_state.gd:99-115 — dc_costume 0: không chơi lại (can_replay false)
    function dailyClick() {
        var st = dailyEntryState();
        if (st === DAILY.LOCKED) return { open: false, toast: 'HOME_TOAST_DAILY_LOCKED' };
        if (st === DAILY.NORMAL) return { open: true, toast: '' };
        return { open: false, toast: 'HOME_TOAST_DAILY_DONE' };
    }

    function ensureMaxDailyAdvanced() {                                           // daily_entry_state.gd:120-121, game_state.gd:1533-1536
        var today = _todayStr();
        if (today > S.max_daily_date) S.max_daily_date = today;
    }

    function dailyDoneTimeText() {                                                // daily_entry_state.gd:76-79
        var s = S.daily_elapsed_sec | 0;
        return _pad2(Math.floor(s / 60)) + ':' + _pad2(s % 60);
    }

    // daily_entry_state.gd:84-87 — chữ = MDData.fmt(tr('HOME_DAILY_TOP_PERCENT'), [số với `decimals` chữ số lẻ + '%'])
    function dailyTopPercent() {
        var top = _snapped(100 - S.daily_beat_percent, 0.1), rt = Math.round(top);
        var tol = Math.max(0.00001, 0.00001 * Math.abs(top));                    // is_equal_approx (CMP_EPSILON)
        return { top: top, decimals: top === rt || Math.abs(top - rt) < tol ? 0 : 1 };
    }

    // ------------------------------------------------------------------ tutorial (tutorial_page.gd:597-618)
    function tutorialConfig() {
        var sp = MDLevels.getSpLevels(), raw = null, i;
        for (i = 0; i < sp.length; i++) if (sp[i].pattern === 'guide') { raw = sp[i]; break; }
        if (!raw) return null;
        var e = MDLevels.decode(raw), sol = [], cells = [];
        for (i = 0; i < 4; i++) sol.push([false, false, false, false]);
        for (i = 0; i < TUTORIAL_SOLUTION.length; i++) {
            sol[TUTORIAL_SOLUTION[i].x][TUTORIAL_SOLUTION[i].y] = true;
            cells.push({ x: TUTORIAL_SOLUTION[i].x, y: TUTORIAL_SOLUTION[i].y });
        }
        return { size: 4, regions: MDLevels.intRegions(e.regionMap), color_map: (e.colorMap || []).slice(), solution: sol, solution_cells: cells };
    }

    // ------------------------------------------------------------------ PANDOKU: chơi lại màn đã qua (anh 01/11)
    // Không có trong gốc. Màn THẮNG ở đường chơi thường (onLevelWon / snapshot tự thắng) ghi tham chiếu đề vào H — khoá lưu
    // riêng 'md_hist' (MDState nạp / ghi qua setHistory / setHistSaver): H = {v: 1, r: [ref màn 1, ref màn 2, ...]}, '' =
    // chưa ghi. ref là MỘT chuỗi:
    //   "<mã>.<cỡ>.<nhóm>.<vị trí>.<biến hình>.<8 hex _pid_h>" (~21 ký tự) — mã R bankData / L LKStyle / G GC / F OneFish
    //   (bank theo cỡ, nhóm = rank), M LKModified / S SP / K LK (bank danh sách, nhóm rỗng = 'levels'); vị trí 0-based
    //   trong nhóm; 8 hex kiểm lại lúc dựng, lệch thì dò theo hash trong cả bank (kho đổi thứ tự vẫn ra đúng đề).
    //   "=<cỡ b36><vùng b36 theo hàng>/<cột lời giải b36>" — đề không có trong kho nào (dự phòng, ~115 ký tự với 10x10).
    // Ô gợi sẵn L1-10 tính lại (MDLevels.prefillList, tất định), màu như lúc chơi (colorMap SP / seed 0). Không giữ mèo pre-cat
    // (trợ giúp DDA của lượt đó, không thuộc đề). replayLevel dựng Result như retry bank và KHÔNG đụng S / RT / H.
    // Màn đã qua mà chưa ghi (qua trước khi có tính năng): đề tất định theo số màn — màn đặc biệt = đề đặc biệt (cố định như
    // gốc); còn lại đúng cỡ màn, rank theo trần strategy của khoảng màn (bốc trọng số bằng hash), đề + biến hình trong pool
    // chọn bằng hash số màn (Park-Miller), ưu tiên đề qua lọc vùng 1 ô như NL11709.
    var HIST_BANKS = { R: 'bankData', L: 'bankDataLKStyle', G: 'bankDataGC', F: 'bankDataOneFish', M: 'bankDataLKModified',
        S: 'bankDataSP', K: 'bankDataLK' };
    var HIST_SIZED = { R: true, L: true, G: true, F: true };
    var HIST_SRC = { R: 'regular', L: 'lkstyle', G: 'gc', F: 'onefish', M: 'lk_mod', S: 'sp', K: 'lk' };
    var HIST_ORDER = ['R', 'L', 'G', 'M', 'S', 'K', 'F'];
    var HIST_FALLBACK_SCAN = 200;           // số đề tối đa dò lọc vùng 1 ô ở đề dự phòng (còn lại lấy đề hợp lệ đầu)

    function _defaultHist() { return { v: 1, r: [] }; }
    function getHistory() { return _clone(H); }
    function setHistory(obj) {
        var h = _defaultHist(), r = obj && typeof obj === 'object' && Array.isArray(obj.r) ? obj.r : [];
        for (var i = 0; i < r.length; i++) h.r.push(typeof r[i] === 'string' ? r[i] : '');
        H = h;
        _histDirty = false;
    }
    function setHistSaver(fn) { _histSaver = typeof fn === 'function' ? fn : null; }

    function _histPut(lv, ref) {
        if (lv <= 0 || !ref) return;
        while (H.r.length < lv) H.r.push('');
        H.r[lv - 1] = ref;
        _histDirty = true;
    }
    function _histGet(lv) { return lv >= 1 && lv <= H.r.length ? H.r[lv - 1] : ''; }
    function _histBankName(code, sz) { return HIST_BANKS[code] + (HIST_SIZED[code] ? sz + 'x' + sz : ''); }
    function _histCode(src) {
        for (var k in HIST_SRC) if (HIST_SRC.hasOwnProperty(k) && HIST_SRC[k] === src) return k;
        return '';
    }
    function _h8(raw) { return String(raw._pid_h || '').substr(0, 8); }

    // vùng 2D -> chuỗi base36 theo hàng (dạng raw._rm của kho); cột lời giải 1D -> base36; giá trị ngoài 0..35 -> null
    function _rmStr(rm, sz) {
        var s = '';
        for (var r = 0; r < sz; r++) {
            if (!rm[r] || rm[r].length !== sz) return null;
            for (var c = 0; c < sz; c++) {
                var v = rm[r][c] | 0;
                if (v < 0 || v >= 36) return null;
                s += v.toString(36);
            }
        }
        return s;
    }
    function _solStr(sol, sz) {
        var s = '';
        for (var r = 0; r < sz; r++) {
            var v = sol[r] | 0;
            if (v < 0 || v >= sz) return null;
            s += v.toString(36);
        }
        return s;
    }

    function _histTransformOf(raw, sz, want, wsol) {
        var e = MDLevels.decode(raw);
        for (var t = 0; t < TRANSFORM_COUNT; t++) {
            var x = MDLevels.applyTransform(e.regionMap, e.solution, sz, t);
            if (_rmStr(x[0], sz) === want && _solStr(x[1], sz) === wsol) return t;
        }
        return -1;
    }

    // dò đề trong một bank (nhóm rank trước): raw._rm thuộc quỹ đạo 8 hướng của đề chơi -> ref
    function _histFind(code, sz, rank, orbit, want, wsol) {
        var b = MDLevels.bank(_histBankName(code, sz)), keys = b.keys.slice(), rk = String(rank), k, i;
        if (keys.indexOf(rk) > 0) { keys.splice(keys.indexOf(rk), 1); keys.unshift(rk); }
        for (k = 0; k < keys.length; k++) {
            var g = b.g[keys[k]] || [];
            for (i = 0; i < g.length; i++) {
                if (g[i]._n !== sz || !_has(orbit, g[i]._rm)) continue;
                var t = _histTransformOf(g[i], sz, want, wsol);
                if (t < 0) continue;
                return [code, sz, keys[k] === 'levels' ? '' : keys[k], i, t, _h8(g[i])].join('.');
            }
        }
        return '';
    }

    // info {size, regions 2D, sol cột 1D, src bank_source, rank} -> ref ('' = không ghi được)
    function _histRefFor(info) {
        var sz = _get(info, 'size', 0) | 0, rm = _get(info, 'regions', []) || [], sol = _get(info, 'sol', []) || [], t, i;
        if (sz <= 0 || rm.length !== sz || sol.length !== sz) return '';
        var want = _rmStr(rm, sz), wsol = _solStr(sol, sz);
        if (want === null || wsol === null) return '';
        var irm = MDLevels.intRegions(rm), isol = [], orbit = {};
        for (i = 0; i < sz; i++) isol.push(sol[i] | 0);
        for (t = 0; t < TRANSFORM_COUNT; t++) orbit[_rmStr(MDLevels.applyTransform(irm, isol, sz, t)[0], sz)] = true;
        var c0 = _histCode(String(_get(info, 'src', ''))), codes = c0 ? [c0] : [];
        for (i = 0; i < HIST_ORDER.length; i++) if (HIST_ORDER[i] !== c0) codes.push(HIST_ORDER[i]);
        for (i = 0; i < codes.length; i++) {
            var ref = _histFind(codes[i], sz, _get(info, 'rank', 0) | 0, orbit, want, wsol);
            if (ref) return ref;
        }
        return '=' + sz.toString(36) + want + '/' + wsol;
    }

    // thắng màn lv ở đường thường: đề _run giao lần cuối (cùng màn), không thì retry params đang giữ cho màn đó
    function _histRecordWon(lv) {
        var d = RT.delivered, info = null;
        if (d && d.level === lv) info = d;
        else if (S.retry_puzzle_level === lv && !_isEmpty(S.retry_puzzle_params)) {
            var p = S.retry_puzzle_params;
            info = { size: _get(p, 'bank_size', 0), regions: _get(p, 'prebuilt_regions', []), sol: _get(p, 'prebuilt_solution', []),
                src: _get(p, 'bank_source', ''), rank: _get(p, 'bank_rank', 0) };
        }
        RT.delivered = null;
        if (info) _histPut(lv, _histRefFor(info));
    }

    // ref -> entry (đã biến hình, gắn _bank_*) | null
    function _histEntry(ref, lv) {
        if (!ref) return null;
        var sz, r, c, e;
        if (ref.charAt(0) === '=') {
            sz = parseInt(ref.charAt(1), 36);
            var body = ref.substr(2).split('/');
            if (!(sz > 0) || body.length !== 2 || body[0].length !== sz * sz || body[1].length !== sz) return null;
            var rm = [], sol = [];
            for (r = 0; r < sz; r++) {
                var row = [];
                for (c = 0; c < sz; c++) row.push(parseInt(body[0].charAt(r * sz + c), 36));
                rm.push(row);
                sol.push(parseInt(body[1].charAt(r), 36));
            }
            return { regionMap: rm, solution: sol, size: sz, _bank_source: '', _bank_source_main: '', _bank_idx: 0,
                _bank_tier: '', _bank_rank: 1, _bank_transform: 0 };
        }
        var f = ref.split('.');
        if (f.length !== 6 || !_has(HIST_BANKS, f[0])) return null;
        var code = f[0], key = f[2] || 'levels', pos = parseInt(f[3], 10) | 0, t = parseInt(f[4], 10) | 0, h = f[5];
        sz = parseInt(f[1], 10) | 0;
        if (sz <= 0 || t < 0 || t >= TRANSFORM_COUNT) return null;
        var b = MDLevels.bank(_histBankName(code, sz)), g = b.g[key] || [], raw = g[pos] || null;
        if (!raw || raw._n !== sz || _h8(raw) !== h) {                            // kho đổi thứ tự: dò theo hash
            raw = null;
            var keys = [key].concat(b.keys);
            for (var k = 0; k < keys.length && !raw; k++) {
                var g2 = b.g[keys[k]] || [];
                for (var i = 0; i < g2.length; i++) {
                    if (g2[i]._n === sz && _h8(g2[i]) === h) { raw = g2[i]; key = keys[k]; pos = i; break; }
                }
            }
        }
        if (!raw) return null;
        e = MDLevels.decode(raw);
        if (t > 0) _transformEntry(e, t);
        var src = HIST_SRC[code], listBank = !HIST_SIZED[code];
        e._bank_source = src;
        e._bank_source_main = lv >= 51 && (code === 'R' || code === 'L' || code === 'G' || code === 'M') ? src : '';
        e._bank_idx = listBank ? _get(raw, '_i', pos + 1) : pos + 1;
        e._bank_tier = _get(raw, 'tier', '');
        e._bank_rank = (listBank ? (code === 'K' ? _get(raw, 'maxR', 1) : _get(raw, 'r', 1)) : (parseInt(key, 10) || 1)) | 0;
        e._bank_transform = t;
        return e;
    }

    // Park-Miller (minimal standard 16807): mọi tích < 2^46 nên số double tính đúng, không cần Math.imul (ES5)
    function _histSeed(lv, salt) {
        var x = (lv * 7919 + salt * 104729 + 12345) % 2147483647;
        if (x <= 0) x += 2147483646;
        for (var i = 0; i < 3; i++) x = (x * 16807) % 2147483647;
        return x;
    }

    function _histPickFrom(lv, sz, rank, tier, strict, isMain) {
        var p = _buildPools(sz, rank, tier, strict, isMain), list = [], i;
        p.regular = _filterV113(p.regular);
        for (i = 0; i < p.regular.length; i++) list.push(['regular', p.regular[i], i]);
        for (i = 0; i < p.lkstyle.length; i++) list.push(['lkstyle', p.lkstyle[i], i]);
        for (i = 0; i < p.gc.length; i++) list.push(['gc', p.gc[i], i]);
        if (!list.length) return null;
        var start = _histSeed(lv, 2) % list.length, t = isMain ? _histSeed(lv, 3) % TRANSFORM_COUNT : 0, first = null;
        for (i = 0; i < list.length; i++) {
            var it = list[(start + i) % list.length], e = MDLevels.decode(it[1]);
            _transformEntry(e, t);
            e._bank_source = it[0];
            e._bank_source_main = isMain ? it[0] : '';
            e._bank_idx = it[2] + 1;
            e._bank_tier = tier;
            e._bank_rank = rank;
            e._bank_transform = t;
            if (!_validateEntry(e, lv)) continue;
            if (!_exceedsSingle(e, AB_SINGLE_LIMIT, sz)) return e;
            if (!first) first = e;
            if (i >= HIST_FALLBACK_SCAN) break;
        }
        return first;
    }

    // đề tất định cho màn đã qua mà chưa ghi (không đọc / ghi trạng thái)
    function _histFallbackEntry(lv) {
        if (isSpecialLevel(lv)) {
            var sp = _specialEntry(lv);
            if (sp && _validateEntry(sp, lv)) return sp;
        }
        var sz = getSize(lv), hard = isHardLevel(lv), rank = 5, tier = 'N', r, j;
        if (!sz) return null;
        if (!hard) {
            var s = lv <= FIXED_R1_UPPER ? 1 : (lv >= 51 ? 4 : (lv >= 21 ? 3 : 2));   // trần strategy (_applyStrategy)
            if (s >= 3) {                                                              // _pickWeighted theo hash
                var w = s === 3 ? WEIGHTS_R3 : WEIGHTS_R4, tot = 0, cum = 0;
                for (j = 0; j < w.length; j++) tot += w[j];
                var rv = _histSeed(lv, 1) % tot;
                for (j = 0; j < w.length - 1; j++) { cum += w[j]; if (rv < cum) break; }
                s = 2 + j;
            }
            rank = _strategyToRank(s);
            tier = _strategyToTier(s);
            if (tier === 'N' && !MDLevels.getLevelsByTier(sz, rank, 'N').length &&
                !MDLevels.getLkStyleLevelsByTier(sz, rank, 'N').length) tier = '';    // TierFallback
        }
        var tries = [[rank, tier], [rank, '']];
        for (r = rank - 1; r >= 1; r--) tries.push([r, '']);
        for (r = rank + 1; r <= MAX_RANK_PROBE; r++) tries.push([r, '']);
        for (j = 0; j < tries.length; j++) {
            var e = _histPickFrom(lv, sz, tries[j][0], tries[j][1], hard, lv >= 51);
            if (e) return e;
        }
        return null;
    }

    function maxPassedLevel() { return Math.max(0, (S.current_level | 0) - 1); }
    function hasReplay(level) { level = level | 0; return level >= 1 && level <= maxPassedLevel(); }
    function hasReplayRecord(level) { return !!_histGet(level | 0); }

    // Result như startLevel (mode 'replay' | 'fail'); config = config retry bank + replay / replay_exact, bank_params mang
    // replay: true, replay_level. Không đổi S / RT / H, không đọc / xoá endgame snapshot.
    function replayLevel(level) {
        var lv = level | 0;
        var res = {
            mode: 'replay', config: null, puzzle: null, color_map: [], kind: KIND.MAIN, is_hard: false,
            pre_type: PRE_TYPE_NONE, pre_cat_position: { x: -1, y: -1 }, lives: 0, puzzle_id: '',
            strategy_steps: [0, 0, 0, 0, 0], daily_first_easy: false, clear_snapshot: false, auto_won: [],
            replay: true, replay_exact: false
        };
        if (!hasReplay(lv)) { res.mode = 'fail'; return res; }
        var e = _histEntry(_histGet(lv), lv), exact = !!e && _validateEntry(e, lv);
        if (!exact) e = _histFallbackEntry(lv);
        if (!e) { res.mode = 'fail'; return res; }
        var sz = (e.size | 0) || e.regionMap.length, pf = MDLevels.prefillList(lv, e.regionMap, e.solution, sz);
        var params = {
            bank_mode: true, bank_size: sz, bank_rank: _get(e, '_bank_rank', 1) | 0, bank_index: _get(e, '_bank_idx', 0),
            prebuilt_regions: _clone(e.regionMap), prebuilt_solution: e.solution.slice(), level_seed: 0,
            prefill_positions: pf, custom_color_map: _clone(_get(e, 'colorMap', [])),
            patternRegions: _clone(_get(e, 'patternRegions', [])), spRegion: _clone(_get(e, 'spRegion', [])),
            retry_level: lv, bank_source: _get(e, '_bank_source', ''), bank_source_main: _get(e, '_bank_source_main', ''),
            bank_tier: _get(e, '_bank_tier', ''), rating: 0, is_elo_delivery: false, eloRating: -1, _elo_e: -1, _elo_k: -1,
            _elo_player_rating: -1, r1_steps: 0, r2_steps: 0, r3_steps: 0, r4_steps: 0, r5_steps: 0,
            replay: true, replay_level: lv
        };
        _setupEntryBank(params, res);
        res.config.replay = true;
        res.config.replay_exact = exact;
        res.config.life_cap = LIFE_CAP;
        res.lives = LIFE_CAP;
        res.color_map = colorMapFor(res.config, res.puzzle.regions);
        res.is_hard = isHardLevel(lv);
        res.replay_exact = exact;
        return res;
    }

    // ------------------------------------------------------------------ truy vấn
    function getCurrentLevel() { return S.current_level; }
    function getCurrentStrategy() { return S.current_strategy; }
    function isGoldenFishPending() { return S.golden_fish_pending; }
    function lastSelect() { return _clone(RT.last_select); }

    return {
        KIND: KIND,
        DAILY: DAILY,
        ENDGAME_SNAPSHOT_VERSION: ENDGAME_SNAPSHOT_VERSION,
        SPECIAL_LEVELS: SPECIAL_LEVELS,
        setRandom: setRandom,
        setNow: setNow,
        setSaver: setSaver,
        defaultState: defaultState,
        getState: getState,
        setState: setState,
        onColdStart: onColdStart,
        startLevel: _api(startLevel),
        retryLevel: _api(retryLevel),
        restartLevel: _api(restartLevel),
        snapshotBase: snapshotBase,
        colorMapFor: colorMapFor,
        onLevelWon: _api(onLevelWon),
        onLevelFailed: _api(onLevelFailed),
        onRevive: _api(onRevive),
        onToolUsed: onToolUsed,
        onBackExit: onBackExit,
        onGoldenFishSkipped: _api(onGoldenFishSkipped),
        isPreCatFxPlayed: isPreCatFxPlayed,
        markPreCatFxPlayed: _api(markPreCatFxPlayed),
        getCurrentLevel: getCurrentLevel,
        getCurrentStrategy: getCurrentStrategy,
        resolveKind: resolveKind,
        isHardLevel: isHardLevel,
        isSpecialLevel: isSpecialLevel,
        getSize: getSize,
        nextLevelIndex: nextLevelIndex,
        getRetryPuzzle: function (level) { return _clone(getRetryPuzzle(level | 0)); },
        isGoldenFishPending: isGoldenFishPending,
        lastSelect: lastSelect,
        dailyEntryState: dailyEntryState,
        dailyClick: dailyClick,
        ensureMaxDailyAdvanced: _api(ensureMaxDailyAdvanced),
        dayOffset: dayOffset,
        dailyConfig: dailyConfig,
        beatPercent: beatPercent,
        onDailyWon: _api(onDailyWon),
        dailyDoneTimeText: dailyDoneTimeText,
        dailyTopPercent: dailyTopPercent,
        tutorialConfig: tutorialConfig,
        // PANDOKU: chơi lại màn đã qua
        maxPassedLevel: maxPassedLevel,
        hasReplay: hasReplay,
        hasReplayRecord: hasReplayRecord,
        replayLevel: replayLevel,
        getHistory: getHistory,
        setHistory: setHistory,
        setHistSaver: setHistSaver,
        // nội bộ cho test (tools/md-tests/select.js, replay.js)
        _t: {
            buildPools: _buildPools, filterV113: _filterV113, pickAt: _pickAt, insertSize: _insertSize,
            hitScenarios: _hitScenarios, jdn: _jdn, normCdf: _normCdf, rt: function () { return RT; },
            histRefFor: _histRefFor, histEntry: _histEntry, histFallback: _histFallbackEntry, histSeed: _histSeed
        }
    };
})();
