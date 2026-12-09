// FILE: src/jsGames/BattleMatch/BMBoard.js
/**
 * BMBoard — bàn cờ 7 cột x 5 hàng của Battle Match: MatchTableManager + MatchBlockManager + BlockCC* của Battle Match 3
 * (decompiled/_global/*.c), logic thuần: không cocos, không thời gian; mọi ngẫu nhiên qua opts.rng (thay Random.Range
 * của Unity, theo đúng thứ tự và số lần rút của bản gốc). Hàng 0 là hàng DƯỚI, cột 0 bên trái.
 *
 * Mô hình: mỗi ô là một "block" có danh tính (như MatchBlockManager): block DI CHUYỂN giữa các ô khi đổi chỗ / rơi / xáo,
 * `cells[r][c]` là blockArr, `blocks` là backupBlockList (35 block theo thứ tự tạo, không bao giờ đổi). Lớp vẽ giữ sprite
 * theo `block.id`. Thứ tự duyệt `blocks` quan trọng: OnStartTurn đi từ CUỐI về đầu, mục tiêu CC của địch / rương quà bốc
 * theo chỉ số trong danh sách này.
 *
 * Block: {id, r, c, ele, state, range, connected, flag, stun, deleted, linkUp, linkRight, ccList, cc}
 *   ele      EleType 0..8, Heal 9, None 10 (đá); -1 = đã xoá, chờ collapse()
 *   state    BlockState: 0 thường, 1 bomb, 2 bomb đã kích (trigger), 3 đã nổ (exploded)
 *   range    bombRange; connected = isConnected (đã nằm trong một đường 3); flag = loangFlag của BFS
 *   stun     stunCount: > 0 thì không đổi chỗ được (Freeze / Stone / Stun cộng dồn)
 *   linkUp / linkRight   que nối upConnect (block dưới) / rightConnect (block trái) đang bật
 *   ccList   [{kind, active, n, orig, move, born}] đúng danh sách BlockCC của block (cả CC đã tắt, gỡ ở startTurn)
 *   cc       tóm tắt cho lớp vẽ: {blackout: lượt còn, freeze: số lớp băng, stone: 0/1, stun: lượt còn}
 *
 * API (theo hợp đồng kế hoạch; THÊM: init, blocks, avail, isAvailable, hint, swap(..., keepOnFail) + {moved, back},
 * activateNext() + {removed, kept, broken}, randomBlock, giftTargets, giftRange, giftBombs, drainEvents):
 *   new BMBoard({ratio: [6], teamEles: [hệ theo slot đội], rng})
 *   elementList, weights; randomElement(); fill(); suffer(isImmediate) -> số lần xáo; init() = fill + suffer(true)
 *   canSwap(r1, c1, r2, c2); swap(r1, c1, r2, c2, keepOnFail) -> {ok, moved, back, matched: [[r, c]...]}
 *   isNewMatchCreated(r, c, dry); hasPossibleMove() (đặt hint); suggestion() -> [[r, c] ô kéo, [r2, c2] ô đích] | null
 *   activateNext() -> null | {ele, cells, count, bomb: {r, c, range} | null, heal, touched, removed, kept, broken}
 *   explodeTriggered() -> [] | [{r, c, range, ele, painted: [[r, c]...], chained: [[r, c]...]}]  (MỘT bomb mỗi lần gọi)
 *   collapse() -> {moves: [{id, c, from, to}], spawns: [{id, r, c, ele}]}
 *   findMatchesAfterSummon() -> bool; hasTriggered() -> [r, c] | null
 *   startTurn(availEles) -> {stunMoved: [[[r, c], [r2, c2]]...], expired: [{kind, r, c}]}
 *   addCC(kind, r, c, dur, move) -> CC có hiệu lực không; makeBomb(r, c, range)
 *   randomBlock() -> block; giftTargets() -> [block, block]; giftRange() -> 1..3; giftBombs() -> [{r, c, range} x2]
 *   drainEvents() -> [{t: 'ccStart' | 'ccEnd', kind, id, r, c, why}]
 *
 * Nhịp gốc mà BMMatch phải ghép (MatchState2..5): người chơi swap trong cửa sổ giờ (swap sai trước match đầu thì trả ô,
 * sau match đầu thì không trả: keepOnFail); hết giờ -> activateNext() lặp tới null (mỗi nhóm 1 combo) -> collapse() ->
 * findMatchesAfterSummon(): có thì quay lại activateNext; không thì hasTriggered() -> explodeTriggered() (đúng MỘT bomb)
 * rồi lại activateNext / collapse / findMatchesAfterSummon...; hết bomb thì xong lượt. Đầu lượt: startTurn(), rồi
 * hasPossibleMove() sai thì suffer(false).
 *
 * Lỗi gốc đã sửa (báo cáo trong sổ tay):
 *  1. Init(randomChance) giữ THAM CHIẾU mảng blockratio của level và InitElementList ghi 2 vào ô có tỉ lệ 0 -> dữ liệu
 *     level bị sửa cho các lần chơi sau trong phiên. Ở đây sao chép mảng.
 *  2. BlockCCStun.OnStartTurn nhảy ô bằng new BlockCCStun(target, turnCountdown) mà ctor lại +1 -> sau lần nhảy đầu stun
 *     không bao giờ đếm lùi (vô hạn tới khi bị match). Ở đây stun mới giữ đúng số lượt còn lại -> hết sau dur + 1 lượt
 *     như GR 4.5 / thiết kế (3 lượt).
 *  3. MatchTableManager.OnStartTurn duyệt block từ cuối về đầu, stun vừa nhảy sang block có chỉ số NHỎ hơn bị xử lý lại
 *     ngay trong cùng lượt (đếm lùi / nhảy 2 lần). Ở đây CC sinh trong lượt không được xử lý lại trong lượt đó.
 *  4. MatchBlockManager.Init (SummonBlock): SetElement(e) rồi mới OnExit các CC còn bật; Stone.OnExit gán element =
 *     originalEle -> block mới sinh ra mang màu cũ của viên đá (hình vẽ lại là e). Ở đây màu mới thắng.
 *  5. SufferTable dùng None (0xa) làm "không cấm màu" -> block đá luôn bị bỏ qua, dồn về ô cuối và bị đổi màu khi
 *     vẫn là đá. Ở đây đá được xáo như block thường và giữ None.
 *  6. MatchState5 hỏi HasMatchesCreatedByNewSummonBlock TRƯỚC HasTriggeredSpecialBlock: ba bomb ĐÃ KÍCH (state 2) cùng
 *     màu thẳng hàng lần nào cũng thành match mới, mà ActivateConnectedBlocks bỏ qua ô kề state 2 và SendPower giữ bomb
 *     lại -> mỗi bomb một nhóm 1 ô, không xoá gì, bàn y nguyên -> State3/4/5 lặp vô hạn (combo đếm mãi, trận kẹt; soak
 *     12/10: 7 / 632 trận). Ở đây findMatchesAfterSummon bỏ qua match mà MỌI ô sẽ nối đều "trơ" (bomb đã kích, bomb Heal
 *     không kích được) -> state 5 đi tiếp tới nổ bomb. Còn ô nào tiến triển được thì match như gốc.
 */
var BMBoard = (function () {
    var R = BMRules;
    var ROWS = 5, COLS = 7, HEAL = 9, NONE = 10;
    var THRESHOLD = 5;                       // GameTools.specialBlockThreshold: nhóm > 5 ô thành bomb, range = count - 5
    // GameTools.directions (.cctor): PairDir(up, right) = lên, phải, xuống, trái
    var DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    // ExplodeTriggerdSpecialBlock (Iterator2.MoveNext RVA 0x38E0D0): lên, xuống, phải, trái
    var BLAST = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    var SUPPLEMENT = [1, 2, 4, 8, 5];        // InitElementList: hệ bù khi đội chưa đủ maxNumOfTeamMember (5) hệ
    var MAX_TEAM = 5;
    var GIFT_W = [45, 35, 20];               // MatchInGameGiftManager.TurnBlockIntoSpecialBlockSequence: range 1/2/3
    var GIFT_RETRY = 101;                    // GetTargetBlocks: bốc lại tối đa 0x65 lần
    var SUFFER_GUARD = 10000;                // gốc lặp vô hạn; chặn để bàn toàn ô bị khoá không treo máy

    function Block(id, r, c) {
        this.id = id; this.r = r; this.c = c;
        this.ele = NONE; this.state = 0; this.range = 0;
        this.connected = false; this.deleted = false; this.flag = -1; this.stun = 0;
        this.linkUp = false; this.linkRight = false;
        this.ccList = [];
        this.cc = { blackout: 0, freeze: 0, stone: 0, stun: 0 };
    }
    function inside(r, c) { return r >= 0 && r < ROWS && c >= 0 && c < COLS; }
    function pos(b) { return [b.r, b.c]; }

    function BMBoard(opts) {
        opts = opts || {};
        this.rng = opts.rng || Math.random;
        this.rows = ROWS; this.cols = COLS;
        this.lastEle = NONE;                 // MatchTableManager..ctor
        this.flagValue = 0;                  // loangFlagValue
        this.turnNo = 0;
        this.hint = null;
        this.ev = [];
        // Lỗi gốc 1: sao chép thay vì giữ tham chiếu mảng blockratio của level.
        this.weights = (opts.ratio || [1, 1, 1, 1, 1, 1]).slice();
        this.chanceSum = 0;                  // Init: cộng TRƯỚC InitElementList, ô 0 -> 2 cộng thêm sau
        for (var i = 0; i < this.weights.length; i++) this.chanceSum += this.weights[i];
        this.elementList = [];
        this.teamEles = [];
        this._initElementList(opts.teamEles || []);
        // eleAvailability: mọi hệ false, Heal / None true, hệ của member true (Init); đầu lượt chỉ còn member không bị
        // choáng (OnStartTurn). Hệ không có trong đội luôn false -> lớp vẽ làm mờ hình trên block (alpha 0.3).
        this.avail = [];
        for (var e = 0; e <= NONE; e++) this.avail[e] = false;
        this.avail[HEAL] = this.avail[NONE] = true;
        for (i = 0; i < this.teamEles.length; i++) this.avail[this.teamEles[i]] = true;
        this.blocks = [];
        this.cells = [];
        for (var r = 0; r < ROWS; r++) {
            var row = [];
            for (var c = 0; c < COLS; c++) {
                var b = new Block(this.blocks.length, r, c);
                row.push(b);
                this.blocks.push(b);
            }
            this.cells.push(row);
        }
    }

    // ---------------------------------------------------------------- sinh màu (GR 2.2 / 2.3)

    /**
     * MatchTableManager.InitElementList (RVA 0x389A2C): hệ của từng member (slot trống bỏ qua) chưa có thì thêm; hệ
     * vừa thêm ở vị trí k mà randomChance[k] = 0 thì đặt 2 (chanceSum + 2). Chưa đủ 5 hệ thì bù theo 1, 2, 4, 8, 5
     * (không đổi tỉ lệ 0 của hệ bù). Cuối cùng thêm Heal.
     */
    BMBoard.prototype._initElementList = function (teamEles) {
        var bits = {}, list = this.elementList, w = this.weights, i;
        for (i = 0; i < teamEles.length; i++) {
            var e = teamEles[i];
            if (e === null || e === undefined || e < 0 || bits[e]) continue;
            list.push(e); bits[e] = true;
            this.teamEles.push(e);
            if (w[list.length - 1] === 0) { w[list.length - 1] = 2; this.chanceSum += 2; }
        }
        if (list.length < MAX_TEAM) {
            for (i = 0; i < SUPPLEMENT.length; i++) {
                if (bits[SUPPLEMENT[i]]) continue;
                list.push(SUPPLEMENT[i]); bits[SUPPLEMENT[i]] = true;
                if (list.length >= MAX_TEAM) break;
            }
        }
        list.push(HEAL);
    };
    /** GetRandomElementWithNoSimilarCheck (RVA 0x38B130): r = Range(0, chanceSum), quét cộng dồn; trượt -> hệ đầu. */
    BMBoard.prototype._pick = function () {
        var r = R.randInt(this.rng, 0, this.chanceSum), cum = 0, w = this.weights;
        for (var i = 0; i < w.length; i++) {
            if (cum <= r && r < w[i] + cum) return this.elementList[i];
            cum += w[i];
        }
        return this.elementList[0];
    };
    /** GetRandomElement (RVA 0x38A148): trùng hệ vừa sinh thì 60% bốc lại một lần (chỉ rút thêm khi trùng). */
    BMBoard.prototype.randomElement = function () {
        var e = this._pick();
        if (e === this.lastEle && this.rng() < R.F(0.6)) e = this._pick();
        this.lastEle = e;
        return e;
    };
    BMBoard.prototype.isAvailable = function (ele) { return !!this.avail[ele]; };

    // ---------------------------------------------------------------- block và CC

    BMBoard.prototype._event = function (t, kind, b, why) {
        this.ev.push({ t: t, kind: kind, id: b.id, r: b.r, c: b.c, why: why });
    };
    BMBoard.prototype.drainEvents = function () { var e = this.ev; this.ev = []; return e; };
    BMBoard.prototype._place = function (b, r, c) { this.cells[r][c] = b; b.r = r; b.c = c; };
    /** Tóm tắt ccList cho lớp vẽ. */
    BMBoard.prototype._refreshCC = function (b) {
        var s = { blackout: 0, freeze: 0, stone: 0, stun: 0 };
        for (var i = 0; i < b.ccList.length; i++) {
            var cc = b.ccList[i];
            if (!cc.active) continue;
            if (cc.kind === 'freeze') s.freeze++;
            else if (cc.kind === 'stone') s.stone = 1;
            else s[cc.kind] = Math.max(s[cc.kind], cc.n);
        }
        b.cc = s;
    };
    /** CC đang bật đầu tiên cùng loại (các ctor Blackout / Stone duyệt ccList từ đầu). */
    BMBoard.prototype._activeCC = function (b, kind) {
        for (var i = 0; i < b.ccList.length; i++) if (b.ccList[i].active && b.ccList[i].kind === kind) return b.ccList[i];
        return null;
    };
    /**
     * OnExit của từng CC: Freeze / Stun trả stunCount (nếu còn > 0), Stone trả stunCount + màu cũ (originalEle),
     * Blackout chỉ gỡ hiệu ứng. summon = gọi từ Init (lỗi gốc 4: không trả màu đá đè màu mới).
     */
    BMBoard.prototype._exit = function (b, cc, why, summon) {
        cc.active = false;
        if (cc.kind === 'freeze' || cc.kind === 'stun') { if (b.stun > 0) b.stun--; }
        else if (cc.kind === 'stone') {
            if (b.stun > 0) b.stun--;
            if (!summon) b.ele = cc.orig;
        }
        this._event('ccEnd', cc.kind, b, why);
    };
    /** MatchBlockManager.OnGetMatched (RVA 0x376A1C): CC đang bật, từ cuối về đầu; Blackout / Freeze / Stun hết, Stone không. */
    BMBoard.prototype._onGetMatched = function (b) {
        for (var i = b.ccList.length - 1; i >= 0; i--) {
            var cc = b.ccList[i];
            if (cc.active && cc.kind !== 'stone') this._exit(b, cc, 'match');
        }
        this._refreshCC(b);
    };
    /** MatchBlockManager.OnNextBlockDestroyed (RVA 0x376E80): chỉ Stone phản ứng (BlockCCStone RVA 0x2B7B84). */
    BMBoard.prototype._nextDestroyed = function (b) {
        var broke = false;
        for (var i = b.ccList.length - 1; i >= 0; i--) {
            var cc = b.ccList[i];
            if (cc.active && cc.kind === 'stone') { this._exit(b, cc, 'break'); broke = true; }
        }
        if (broke) this._refreshCC(b);
        return broke;
    };
    /**
     * MatchBlockManager.Init (RVA 0x3761FC): SetElement, vị trí, tắt sáng / que nối, state 0, OnExit mọi CC đang bật
     * (cuối -> đầu), xoá ccList, stunCount = 0. Không đụng connected / deleted (SummonNewBlocks lo).
     */
    BMBoard.prototype._init = function (b, e, r, c) {
        b.ele = e;
        b.r = r; b.c = c;
        b.linkUp = b.linkRight = false;
        b.state = 0;
        for (var i = b.ccList.length - 1; i >= 0; i--) {
            if (b.ccList[i].active) this._exit(b, b.ccList[i], 'summon', true);
        }
        b.ccList = [];
        b.stun = 0;
        b.ele = e;                           // lỗi gốc 4: màu mới thắng màu đá
        this._refreshCC(b);
    };
    /** SetSpecialBlock (RVA 0x376FB8). */
    BMBoard.prototype._setSpecial = function (b, range) { b.state = 1; b.range = range; };
    /** TriggerSpecialBlock (RVA 0x3771B4): chỉ bomb chưa kích, không phải Heal. */
    BMBoard.prototype._trigger = function (b) { if (b.state === 1 && b.ele !== HEAL) b.state = 2; };
    BMBoard.prototype.makeBomb = function (r, c, range) { this._setSpecial(this.cells[r][c], range); };

    /**
     * CC lên block (lambda OnCastAttack của MatchEnemyManager: new BlockCCx(block, ...) rồi ccList.Add):
     *  blackout  BlockCCBlackout(block, dur) (RVA 0x2B6DC8): đã có Blackout đang bật thì nâng lượt của nó lên
     *            max(dur + 1, còn lại) và cái mới tắt ngay; không thì turnCountdown = dur + 1. Không cộng stunCount.
     *  freeze    BlockCCFreeze (RVA 0x2B74B0): stunCount + 1, không gộp, không hết theo lượt.
     *  stone     BlockCCStone (RVA 0x2B78D0): đã có Stone đang bật thì cái mới tắt; không thì stunCount + 1,
     *            originalEle = element, element = None.
     *  stun      BlockCCStun(block, dur, sfx, move) (RVA 0x2B7F4C): turnCountdown = dur + 1, stunCount + 1; địch gọi với
     *            move = false (lượt đầu không nhảy) — mặc định ở đây.
     * Trả true nếu CC mới có hiệu lực.
     */
    BMBoard.prototype.addCC = function (kind, r, c, dur, move) {
        var b = this.cells[r][c], cc = { kind: kind, active: true, n: 0, orig: 0, move: true, born: -1 };
        if (kind === 'blackout') {
            var ex = this._activeCC(b, 'blackout');
            if (ex) { ex.n = Math.max(dur + 1, ex.n); cc.active = false; }
            else cc.n = dur + 1;
        } else if (kind === 'freeze') {
            b.stun++;
        } else if (kind === 'stone') {
            if (this._activeCC(b, 'stone')) cc.active = false;
            else { b.stun++; cc.orig = b.ele; b.ele = NONE; }
        } else if (kind === 'stun') {
            cc.n = dur + 1; cc.move = !!move; b.stun++;
        } else return false;
        b.ccList.push(cc);
        if (cc.active) this._event('ccStart', kind, b, 'add');
        this._refreshCC(b);
        return cc.active;
    };

    /**
     * MatchTableManager.OnStartTurn (RVA 0x386908): cập nhật eleAvailability (availEles = hệ của member KHÔNG bị choáng;
     * bỏ trống thì giữ nguyên), rồi block từ CUỐI backupBlockList về đầu: ccList từ cuối về đầu, CC đã tắt thì gỡ, còn
     * bật thì OnStartTurn:
     *  - Blackout (RVA 0x2B7258): turnCountdown - 1, <= 0 thì hết;
     *  - Stun (RVA 0x2B80B4): turnCountdown - 1, < 1 thì hết; lượt đầu của stun do địch gắn (move = false) chỉ bật cờ;
     *    các lượt sau d = Range(0, 4) theo GameTools.directions, ô kề trong bàn thì tắt stun này (stunCount - 1) và gắn
     *    stun mới (stunCount + 1) sang ô đó; ra ngoài bàn thì đứng yên (vẫn tốn một lần rút);
     *  - Freeze / Stone: không đổi theo lượt.
     * Lỗi gốc 2 + 3: stun mới giữ đúng số lượt còn lại và không bị xử lý lại trong cùng lượt.
     */
    BMBoard.prototype.startTurn = function (availEles) {
        var i, j, res = { stunMoved: [], expired: [] };
        if (availEles) {
            for (i = 0; i < this.teamEles.length; i++) this.avail[this.teamEles[i]] = false;
            for (i = 0; i < availEles.length; i++) this.avail[availEles[i]] = true;
        }
        this.turnNo++;
        for (i = this.blocks.length - 1; i >= 0; i--) {
            var b = this.blocks[i], dirty = false;
            for (j = b.ccList.length - 1; j >= 0; j--) {
                var cc = b.ccList[j];
                if (!cc.active) { b.ccList.splice(j, 1); continue; }
                if (cc.born === this.turnNo) continue;
                if (cc.kind === 'blackout') {
                    cc.n--;
                    if (cc.n <= 0) { this._exit(b, cc, 'turn'); res.expired.push({ kind: cc.kind, r: b.r, c: b.c }); }
                    dirty = true;
                } else if (cc.kind === 'stun') {
                    dirty = true;
                    cc.n--;
                    if (cc.n < 1) { this._exit(b, cc, 'turn'); res.expired.push({ kind: cc.kind, r: b.r, c: b.c }); continue; }
                    if (!cc.move) { cc.move = true; continue; }
                    var d = DIRS[R.randInt(this.rng, 0, DIRS.length)], nr = b.r + d[0], nc = b.c + d[1];
                    if (!inside(nr, nc)) continue;
                    this._exit(b, cc, 'jump');
                    var t = this.cells[nr][nc];
                    t.stun++;
                    t.ccList.push({ kind: 'stun', active: true, n: cc.n, orig: 0, move: true, born: this.turnNo });
                    this._event('ccStart', 'stun', t, 'jump');
                    this._refreshCC(t);
                    res.stunMoved.push([[b.r, b.c], [nr, nc]]);
                }
            }
            if (dirty) this._refreshCC(b);
        }
        return res;
    };

    // ---------------------------------------------------------------- bàn đầu, xáo (GR 2.4)

    /** Init: 35 block theo thứ tự tạo (hàng 0 trước, trái -> phải), mỗi block một GetRandomElement. */
    BMBoard.prototype.fill = function () {
        for (var i = 0; i < this.blocks.length; i++) {
            var b = this.blocks[i], r = Math.floor(i / COLS), c = i % COLS;
            var e = this.randomElement();
            b.connected = false; b.deleted = false;
            this._init(b, e, r, c);
            this.cells[r][c] = b;
        }
        this.hint = null;
    };
    /**
     * SufferTable(isImmediate) (RVA 0x38A1AC): gom 35 block theo hàng; trộn: i từ cuối về đầu đổi với Range(0, 35)
     * (cả danh sách — không phải Fisher-Yates chuẩn, giữ như gốc); đặt lại từng ô theo hàng: nếu 2 ô trái cùng màu thì
     * cấm màu đó, 2 ô dưới cùng màu thì cấm màu đó; tìm từ CUỐI danh sách block đầu tiên không trùng màu cấm; không có
     * thì GetRandomElement tới khi hợp lệ và đổi màu block đầu danh sách. Xong mà !HasPossibleMove thì xáo lại từ đầu.
     * isImmediate chỉ khác ở hoạt cảnh (gốc: dồn về chữ "xáo" sufferDur 1,0 s); trả số lần xáo.
     * Lỗi gốc 5: "không cấm màu nào" được ghi bằng 0xa = None, trùng màu của block đá -> đá luôn bị bỏ qua khi tìm, dồn
     * về các ô cuối (hàng trên, bên phải) rồi bị nhánh dự phòng SetElement thành màu thường trong khi CC đá vẫn bật (khoá,
     * match được theo màu mới). Ở đây "không cấm" là -1 và None không bao giờ bị cấm (None không match) -> đá được xáo
     * như mọi block, giữ nguyên là đá.
     */
    BMBoard.prototype.suffer = function (isImmediate) {
        var cells = this.cells, passes = 0, r, c;
        do {
            passes++;
            var list = [];
            for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) list.push(cells[r][c]);
            for (var i = list.length - 1; i >= 0; i--) {
                var j = R.randInt(this.rng, 0, list.length), t = list[i];
                list[i] = list[j]; list[j] = t;
            }
            for (r = 0; r < ROWS; r++) {
                for (c = 0; c < COLS; c++) {
                    var left = -1, down = -1, p;
                    p = c - 2 >= 0 ? cells[r][c - 1].ele : NONE;
                    if (p !== NONE && p === cells[r][c - 2].ele) left = p;
                    p = r - 2 >= 0 ? cells[r - 1][c].ele : NONE;
                    if (p !== NONE && p === cells[r - 2][c].ele) down = p;
                    var k = list.length - 1;
                    while (k >= 0 && (list[k].ele === left || list[k].ele === down)) k--;
                    if (k < 0) {
                        var e;
                        do { e = this.randomElement(); } while (e === left || e === down);
                        list[0].ele = e;     // SetElement: chỉ đổi màu, state / CC giữ nguyên
                        k = 0;
                    }
                    this._place(list[k], r, c);
                    list.splice(k, 1);
                }
            }
        } while (!this.hasPossibleMove() && passes < SUFFER_GUARD);
        return passes;
    };
    BMBoard.prototype.init = function () {
        this.fill();
        return this.suffer(true);
    };

    // ---------------------------------------------------------------- đổi chỗ, match (GR 2.5 / 2.6)

    /** CanTwoBlockSwap (RVA 0x38CC20): kề nhau (IsAdjacent), cả hai stunCount < 1 và chưa connected (isMoving: lớp vẽ). */
    BMBoard.prototype._canSwapBlocks = function (b1, b2) {
        return Math.abs(b1.r - b2.r) + Math.abs(b1.c - b2.c) === 1 &&
            b1.stun < 1 && !b1.connected && b2.stun < 1 && !b2.connected;
    };
    BMBoard.prototype.canSwap = function (r1, c1, r2, c2) {
        if (!inside(r1, c1) || !inside(r2, c2)) return false;
        return this._canSwapBlocks(this.cells[r1][c1], this.cells[r2][c2]);
    };
    /** SetUpConnection / SetRightConnection (RVA 0x376B54 / 0x376954): sáng + connected, OnGetMatched nếu mới connected. */
    BMBoard.prototype._link = function (a, b, up, out) {
        if (up) a.linkUp = true; else a.linkRight = true;
        if (!a.connected) this._onGetMatched(a);
        a.connected = true;
        if (!b.connected) this._onGetMatched(b);
        b.connected = true;
        if (out.indexOf(a) < 0) out.push(a);
        if (out.indexOf(b) < 0) out.push(b);
    };
    /**
     * IsNewMatchCreated(row, col, element) (RVA 0x38BB60): None không bao giờ match; đếm ô liền cùng màu tối đa 2 mỗi
     * phía (dừng ở ô khác màu đầu tiên); dọc = trên + dưới > 1 hoặc ngang = phải + trái > 1 là match và nối cả đoạn.
     * Không xét state / stun / connected của ô bên cạnh. out = null: chỉ hỏi (dry).
     */
    BMBoard.prototype._match = function (row, col, ele, out) {
        if (ele === NONE) return false;
        var cells = this.cells, n = this._runs(row, col, ele), up = n[0], down = n[1], right = n[2], left = n[3], i;
        var v = up + down, h = right + left;
        if (out) {
            if (v > 1) for (i = 0; i < v; i++) this._link(cells[row - down + i][col], cells[row - down + i + 1][col], true, out);
            if (h > 1) for (i = 0; i < h; i++) this._link(cells[row][col - left + i], cells[row][col - left + i + 1], false, out);
        }
        return v > 1 || h > 1;
    };
    /** Vòng đếm của IsNewMatchCreated: số ô liền cùng màu (tối đa 2) [trên, dưới, phải, trái] của (row, col). */
    BMBoard.prototype._runs = function (row, col, ele) {
        var cells = this.cells, up = 0, down = 0, right = 0, left = 0;
        for (var k = 0; k < 2; k++) {
            if (k === up && row + k + 1 < ROWS && cells[row + k + 1][col].ele === ele) up++;
            if (k === down && row - 1 - k >= 0 && cells[row - 1 - k][col].ele === ele) down++;
            if (k === right && col + k + 1 < COLS && cells[row][col + k + 1].ele === ele) right++;
            if (k === left && col - 1 - k >= 0 && cells[row][col - 1 - k].ele === ele) left++;
        }
        return [up, down, right, left];
    };
    /** Lỗi gốc 6: các block mà _match(row, col, ele, out) SẼ nối — đếm y hệt, không nối, không OnGetMatched. */
    BMBoard.prototype._matchCells = function (row, col, ele, out) {
        if (ele === NONE) return;
        var cells = this.cells, n = this._runs(row, col, ele), up = n[0], down = n[1], right = n[2], left = n[3], i, b;
        if (up + down > 1) for (i = 0; i <= up + down; i++) { b = cells[row - down + i][col]; if (out.indexOf(b) < 0) out.push(b); }
        if (right + left > 1) for (i = 0; i <= right + left; i++) { b = cells[row][col - left + i]; if (out.indexOf(b) < 0) out.push(b); }
    };
    /** Lỗi gốc 6: block "trơ" — nằm trong nhóm cũng không đổi gì: bomb đã kích (loang bỏ qua, SendPower giữ lại) và bomb
     *  Heal (TriggerSpecialBlock bỏ qua Heal nên state 1 mãi; chỉ lần bốc thứ 101 của rương quà mới đặt được). */
    function inert(b) { return b.state === 2 || (b.state === 1 && b.ele === HEAL); }
    BMBoard.prototype.isNewMatchCreated = function (r, c, dry) {
        return this._match(r, c, this.cells[r][c].ele, dry ? null : []);
    };
    /**
     * Swap coroutine (MatchTableManager.<Swap>c__Iterator0.MoveNext RVA 0x38E3F0): CanTwoBlockSwap -> đổi chỗ ->
     * IsNewMatchCreated ở ô mới của b1 rồi của b2 (cả hai đều chạy) -> sai mà requireSwapBack thì đổi lại.
     * keepOnFail = MatchState2.OnMoveBlock sau match đầu tiên của lượt (requireSwapBack = false, hết giờ ngay).
     */
    BMBoard.prototype.swap = function (r1, c1, r2, c2, keepOnFail) {
        if (!this.canSwap(r1, c1, r2, c2)) return { ok: false, moved: false, back: false, matched: [] };
        var b1 = this.cells[r1][c1], b2 = this.cells[r2][c2], out = [];
        this._place(b1, r2, c2);
        this._place(b2, r1, c1);
        var m1 = this._match(b1.r, b1.c, b1.ele, out);
        var m2 = this._match(b2.r, b2.c, b2.ele, out);
        var ok = m1 || m2, back = false;
        if (!ok && !keepOnFail) {
            this._place(b1, r1, c1);
            this._place(b2, r2, c2);
            back = true;
        }
        return { ok: ok, moved: true, back: back, matched: out.map(pos) };
    };

    // ---------------------------------------------------------------- gợi ý (GR 2.11)

    /**
     * SetupSuggestion (RVA 0x38C354): xét cặp (0,1), (0,2), (1,2) — cặp (0,1) là cặp chéo nên không bao giờ thẳng hàng.
     * Cặp cùng hàng: ô lẻ đổi với ô [hàng của cặp][cột ô lẻ]; cùng cột: với ô [hàng ô lẻ][cột của cặp]; đổi được
     * (CanTwoBlockSwap) thì mũi tên đặt ở ô lẻ, chỉ về ô đích.
     */
    BMBoard.prototype._setupSuggestion = function (L) {
        var P = [[0, 1, 2], [0, 2, 1], [1, 2, 0]];
        for (var i = 0; i < P.length; i++) {
            var a = L[P[i][0]], b = L[P[i][1]], odd = L[P[i][2]], t = null;
            if (a.r === b.r) t = this.cells[a.r][odd.c];
            else if (a.c === b.c) t = this.cells[odd.r][a.c];
            if (t && this._canSwapBlocks(odd, t)) { this.hint = [[odd.r, odd.c], [t.r, t.c]]; return true; }
        }
        return false;
    };
    /**
     * HasCloseBlockWithTheSameElement 7 tham số (RVA 0x38C22C) + 5 tham số (RVA 0x38CCB4): cửa sổ 2x2 góc dưới trái
     * (r, c): k = 1, 2 xét (r+k-1, c-1), (r+k-1, c+2), (r-1, c+k-1), (r+2, c+k-1) theo đúng thứ tự đó.
     */
    BMBoard.prototype._hasClose = function (b1, b2, lowerRow, leftCol, ele) {
        for (var k = 1; k <= 2; k++) {
            if (this._closeAt(b1, b2, lowerRow + k, leftCol, ele)) return true;
            if (this._closeAt(b1, b2, lowerRow + k, leftCol + 3, ele)) return true;
            if (this._closeAt(b1, b2, lowerRow, leftCol + k, ele)) return true;
            if (this._closeAt(b1, b2, lowerRow + 3, leftCol + k, ele)) return true;
        }
        return false;
    };
    BMBoard.prototype._closeAt = function (b1, b2, row, col, ele) {
        if (!inside(row, col) || this.cells[row][col].ele !== ele) return false;
        return this._setupSuggestion([b1, b2, this.cells[row][col]]);
    };
    /**
     * HasPossibleMove (RVA 0x38B2B0): quét cửa sổ 2x2 r 0..3, c 0..5; cặp chéo (r,c)-(r+1,c+1) rồi (r+1,c)-(r,c+1) cùng
     * màu, cả hai chưa connected -> tìm ô thứ ba quanh cửa sổ. Chỉ thấy nước đi tạo từ cặp chéo: mẫu thẳng "XX_X" không
     * được tính (giữ như gốc — bàn chỉ còn mẫu đó vẫn bị xáo).
     */
    BMBoard.prototype.hasPossibleMove = function () {
        var cells = this.cells;
        this.hint = null;
        for (var r = 0; r < ROWS - 1; r++) {
            for (var c = 0; c < COLS - 1; c++) {
                var a = cells[r][c], b = cells[r + 1][c + 1];
                if (a.ele === b.ele && !a.connected && !b.connected && this._hasClose(a, b, r - 1, c - 1, a.ele)) return true;
                a = cells[r + 1][c]; b = cells[r][c + 1];
                if (a.ele === b.ele && !a.connected && !b.connected && this._hasClose(a, b, r - 1, c - 1, a.ele)) return true;
            }
        }
        return false;
    };
    BMBoard.prototype.suggestion = function () { return this.hasPossibleMove() ? this.hint : null; };

    // ---------------------------------------------------------------- loang, bomb (GR 2.7 / 2.8)

    /**
     * SendPowerToTeamMemberEffect (RVA 0x377760): tắt sáng / que nối, connected = false; ô thường: nếu là ô cuối BFS
     * đủ điều kiện và không phải Heal thì thành bomb (giữ lại), không thì xoá; bomb (1 / 2) thì kích và giữ lại; ô đã
     * nổ (3) thì xoá.
     */
    BMBoard.prototype._sendPower = function (b, special, range) {
        b.linkUp = b.linkRight = false;
        b.connected = false;
        if (b.state === 0) {
            if (b.ele !== HEAL && special) { this._setSpecial(b, range); return 'bomb'; }
        } else if (b.state === 1 || b.state === 2) {
            this._trigger(b);
            return 'kept';
        }
        b.deleted = true;
        b.ele = -1;
        return 'removed';
    };
    /**
     * ActivateConnectedBlocks (RVA 0x387214): loangFlagValue + 1; hạt giống = ô connected đầu tiên theo hàng rồi cột
     * (FindOneConnectedBlock, hạt giống KHÔNG được đánh cờ); BFS, mỗi ô xét 4 hướng theo directions từ CUỐI về đầu
     * (trái, dưới, phải, trên); ô kề chưa có cờ và không phải bomb đã kích (state 2) thì đánh cờ: connected cùng màu ->
     * vào nhóm + TriggerSpecialBlock (state 2 / 3 sau đó -> nhóm "có đặc biệt"); còn lại -> OnNextBlockDestroyed (phá
     * đá). "Có đặc biệt" còn bật khi chính ô đang xét có state 1. Xét xong mỗi ô là SendPower ngay: ô cuối cùng của BFS,
     * nhóm > 5 ô và không có đặc biệt -> bomb range = count - 5. Power do lớp trận cộng (DelayThenUpdatePowerData: Heal
     * -> AddRecovery(count), còn lại StackPower(count) cho member cùng hệ).
     * Hạt giống bị chính ô kề trong nhóm gọi OnNextBlockDestroyed (nó đã hết connected) — giữ như gốc, không tính vào
     * touched. touched = ô ngoài nhóm bị gọi OnNextBlockDestroyed; broken = ô có đá vỡ; removed = ô bị xoá (ele -1);
     * kept = bomb trong nhóm (giữ lại, đã kích).
     */
    BMBoard.prototype.activateNext = function () {
        var F = this.flagValue + 1;
        if (F > 2000000000) F = 1;
        this.flagValue = F;
        var cells = this.cells, seed = null, r, c;
        for (r = 0; r < ROWS && !seed; r++) for (c = 0; c < COLS; c++) if (cells[r][c].connected) { seed = cells[r][c]; break; }
        if (!seed) return null;
        var list = [seed], ele = seed.ele, special = false;
        var res = { ele: ele, cells: null, count: 0, bomb: null, heal: ele === HEAL, touched: [], removed: [], kept: [], broken: [] };
        for (var i = 0; i < list.length; i++) {
            var b = list[i];
            if (b.state === 1) special = true;
            for (var d = DIRS.length - 1; d >= 0; d--) {
                var nr = b.r + DIRS[d][0], nc = b.c + DIRS[d][1];
                if (!inside(nr, nc)) continue;
                var n = cells[nr][nc];
                if (n.flag === F || n.state === 2) continue;
                n.flag = F;
                if (n.connected && n.ele === b.ele) {
                    list.push(n);
                    this._trigger(n);
                    if (n.state === 2 || n.state === 3) special = true;
                } else {
                    if (this._nextDestroyed(n)) res.broken.push(pos(n));
                    if (list.indexOf(n) < 0) res.touched.push(pos(n));
                }
            }
            var count = list.length, last = i + 1 >= count && !special && count > THRESHOLD;
            var what = this._sendPower(b, last, count - THRESHOLD);
            if (what === 'bomb') res.bomb = { r: b.r, c: b.c, range: b.range };
            else if (what === 'kept') res.kept.push(pos(b));
            else res.removed.push(pos(b));
        }
        res.cells = list.map(pos);
        res.count = list.length;
        this.hint = null;
        return res;
    };
    /** HasTriggeredSpecialBlock (RVA 0x388B00): ô state 2 đầu tiên theo hàng rồi cột. */
    BMBoard.prototype.hasTriggered = function () {
        for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) if (this.cells[r][c].state === 2) return [r, c];
        return null;
    };
    /**
     * MatchState5 nổ MỘT bomb mỗi lượt qua (ExplodeTriggerdSpecialBlock, Iterator2 RVA 0x38E0D0): ExplodeSpecialBlock
     * (state 3, block ở lại bàn), chờ triggerSpecialBlockEffectDur 0,3 s, rồi ExplodeInOneDirection (RVA 0x38D218) lần lượt
     * lên, xuống, phải, trái: k = 1..range, ra ngoài bàn thì dừng; gặp bomb (1 / 2) thì kích nó và dừng hướng đó; còn lại
     * SetElement(màu tâm) — kể cả ô đá / ô đã nổ (state, CC giữ nguyên). Ô sơn chưa connected: match được tìm ở lượt
     * findMatchesAfterSummon kế tiếp (gốc: callback -> MatchState3 -> State4 -> State5).
     */
    BMBoard.prototype.explodeTriggered = function () {
        var at = this.hasTriggered();
        if (!at) return [];
        var b = this.cells[at[0]][at[1]], out = { r: b.r, c: b.c, range: b.range, ele: b.ele, painted: [], chained: [] };
        if (b.state === 2) b.state = 3;
        for (var d = 0; d < BLAST.length; d++) {
            var r = b.r, c = b.c;
            for (var k = 0; k < b.range; k++) {
                r += BLAST[d][0]; c += BLAST[d][1];
                if (!inside(r, c)) break;
                var n = this.cells[r][c];
                if (n.state === 1 || n.state === 2) { this._trigger(n); out.chained.push([r, c]); break; }
                n.ele = b.ele;
                out.painted.push([r, c]);
            }
        }
        this.hint = null;
        return [out];
    };

    // ---------------------------------------------------------------- rơi, sinh mới (GR 2.9)

    /**
     * SummonNewBlocks (RVA 0x387F2C): từng cột trái -> phải: block còn lại dồn xuống theo thứ tự hàng (gốc DOMoveY 0,3 s
     * nếu đổi hàng); rồi duyệt lại cột theo sắp xếp CŨ, mỗi block đã xoá SummonBlock(GetRandomElement()) vào hàng trống
     * kế tiếp (dưới -> trên; gốc hiện ở hàng + 2, rơi 0,25 s, hiện dần 0,15 s). Cuối cùng mọi block (backupBlockList cuối
     * -> đầu) bỏ connected / deleted và ghi lại blockArr.
     */
    BMBoard.prototype.collapse = function () {
        var cells = this.cells, moves = [], spawns = [], r, c;
        for (c = 0; c < COLS; c++) {
            var newRow = 0;
            for (r = 0; r < ROWS; r++) {
                var b = cells[r][c];
                if (b.deleted) continue;
                if (newRow !== b.r) moves.push({ id: b.id, c: c, from: b.r, to: newRow });
                b.r = newRow; b.c = c;
                newRow++;
            }
            if (newRow < ROWS) {
                for (r = 0; r < ROWS; r++) {
                    var g = cells[r][c];
                    if (!g.deleted) continue;
                    var e = this.randomElement();
                    g.deleted = false;
                    this._init(g, e, newRow, c);
                    spawns.push({ id: g.id, r: newRow, c: c, ele: e });
                    newRow++;
                }
            }
        }
        for (var i = this.blocks.length - 1; i >= 0; i--) {
            var x = this.blocks[i];
            x.connected = false; x.deleted = false;
            cells[x.r][x.c] = x;
        }
        this.hint = null;
        return { moves: moves, spawns: spawns };
    };
    /**
     * HasMatchesCreatedByNewSummonBlock (RVA 0x3888CC): IsNewMatchCreated cho mọi ô chưa connected (không dừng sớm).
     * Lỗi gốc 6: chạy khô trước — mọi ô sẽ nối đều trơ (bomb đã kích...) thì trả false, không nối gì (match đó không bao giờ
     * xoá được ô nào, nối là lặp State3/4/5 mãi), để state 5 nổ bomb. Tập ô chạy khô trùng tập ô thật: ô nào nằm trên một
     * đoạn 3 cùng màu thì lượt quét thật nối nó (lúc tới lượt nó, hoặc sớm hơn qua ô khác của đoạn).
     */
    BMBoard.prototype.findMatchesAfterSummon = function () {
        var any = false, out = [], dry = [], r, c, i, b;
        for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) {
            b = this.cells[r][c];
            if (!b.connected) this._matchCells(r, c, b.ele, dry);
        }
        for (i = 0; i < dry.length && inert(dry[i]); i++) { /* tìm ô không trơ */ }
        if (dry.length && i === dry.length) return false;
        for (r = 0; r < ROWS; r++) {
            for (c = 0; c < COLS; c++) {
                b = this.cells[r][c];
                if (!b.connected) any = this._match(r, c, b.ele, out) || any;
            }
        }
        return any;
    };

    // ---------------------------------------------------------------- mục tiêu ngẫu nhiên: địch, rương quà (GR 4.5 / 5.7)

    /** MatchEnemyManager.OnCastAttack (RVA 0x37A934): backupBlockList[Range(0, maxRow * maxCol)], không loại ô nào. */
    BMBoard.prototype.randomBlock = function () {
        return this.blocks[R.randInt(this.rng, 0, ROWS * COLS)];
    };
    /**
     * MatchInGameGiftManager.GetTargetBlocks (RVA 0x37F8D8): 2 lần, mỗi lần bốc backupBlockList[Range(0, 35)]; ô Heal /
     * None / bomb chưa kích (state 1) thì bốc lại, tối đa 101 lần (lần cuối không xét). Hai lần có thể trúng một block.
     */
    BMBoard.prototype.giftTargets = function () {
        var out = [], n = this.blocks.length;
        for (var t = 0; t < 2; t++) {
            var b = this.blocks[R.randInt(this.rng, 0, n)], j = 0;
            do {
                if (b.ele !== HEAL && b.ele !== NONE && b.state !== 1) break;
                b = this.blocks[R.randInt(this.rng, 0, n)];
                j++;
            } while (j < GIFT_RETRY);
            out.push(b);
        }
        return out;
    };
    /** TurnBlockIntoSpecialBlockSequence: SetSpecialBlock(GetRandomIndex([45, 35, 20]) + 1). */
    BMBoard.prototype.giftRange = function () { return R.weightedIndex(this.rng, GIFT_W) + 1; };
    BMBoard.prototype.giftBombs = function () {
        var t = this.giftTargets(), out = [];
        for (var i = 0; i < t.length; i++) {
            var range = this.giftRange();
            this._setSpecial(t[i], range);
            out.push({ r: t[i].r, c: t[i].c, range: range });
        }
        return out;
    };

    return BMBoard;
})();
