// FILE: src/jsGames/HopBox/HBCore.js
/**
 * Lõi luật HopBox (Chick Carton) = luật Fluffy Drop 1.22.0 viết lại ES5, KHÔNG đụng cc (chạy được trong node).
 * Bám đúng MvpLevelRuntime + PieceModel của gốc (mã giả Ghidra, RVA arm64 ghi ở từng hàm). "hố" = piece, "bé" = cat.
 *
 *   var b = HBCore.create(levelJson, { immediateDispenser: true });
 *   b.tryStep(pi, 1, 0);            // đẩy hố pi sang phải 1 ô (TryMovePieceOneStep) -> true/false
 *   var ev = b.drain();             // sự kiện cho lớp hiển thị: move / eat / innerDone / done / colorDone / ice / mystery / key / win
 *   b.isWin();
 *
 * Dữ liệu màn (của MÌNH, sinh máy bởi HBGen; không phải định dạng gốc):
 *   { id, w, h, rows: ['xxxxxxx', 'x.....x', ...]   '.' sàn, '#' tường trong, 'x' ngoài bàn (vòng viền / ô đen)
 *     pieces: [{ id, c, x, y, cells: [[dx,dy]..], need, arrow?, inner?: [màu, cần], star?, lock?: [màu, số chìa], ice?, mystery?,
 *                stone?, gates?: [[lx,ly,mask]..] }],
 *     cats: [[x, y, màu, sao?, màuChìa?, búa?, màuKéo?, pinata?]],   sao 0/1, màuChìa / màuKéo -1 = không có, búa 0/1
 *     disp: [{ x, y, t: 1 CardBox | 2 Tower, f: hướng 0..3, q: [màu | [màu, sao, màuChìa, búa, màuKéo]] }],
 *     groups?: [[id, id..]], floors?: [[x, y, màu]],
 *     crates?: [{ cells: [[x,y]..], n: số búa để vỡ }],     thùng (màn 200 iOS)
 *     ropes?: [{ cells: [[x,y]..], c: màu, n: số nấc }],   dây (màn 300)
 *     bars?: [{ x, y, d: 0 Up..3 Left, n: dài }],          rào (màn 450)
 *     spikes?: [{ cells: [[x,y]..], n: số lần qua, up?: [[x,y]..] }] }   gai đếm ngược (gốc tắt ở lộ trình chính)
 *
 * Toạ độ ô: x phải, y XUỐNG (như gốc). Chỉ số ô n = y * w + x.
 * THÙNG là hố behavior 2 nối SAU pieces (đúng loader gốc ParseCratesAsPieces RVA 0x022B6DA4): board.P = số hố + số thùng,
 * board.P0 = số hố trong lv.pieces; id thùng = id lớn nhất + 1, +2... (GetNextSyntheticPieceId RVA 0x022B6CDC).
 * PINATA (meta, màn 31): bé thêm vào lv.cats trước khi tạo bàn (cờ thứ 8 = 1) - xem HBCore.pinataCells.
 */
var HBCore = (function () {
    var DIRS = HBTune.DIRS;

    function Board(lv, opts) {
        opts = opts || {};
        this.lv = lv;
        this.opts = {
            immediateDispenser: opts.immediateDispenser !== false,  // true: bé tiếp theo của máy nhả rút ngay (bot / solver)
            innerWait: !!opts.innerWait,                            // true: hố chờ hoạt cảnh tách lớp (view gọi endInnerWait)
            canProcessImmediate: opts.canProcessImmediate || null, // view: máy nhả đang chạy hoạt cảnh thì xếp hàng
            events: opts.events !== false
        };
        var w = lv.w, h = lv.h, n = w * h, i, j, x, y;
        this.w = w; this.h = h; this.n = n;
        // ---- lớp sân (tĩnh)
        this.floor = new Uint8Array(n);   // 1 = ô sân (GridLayer.Empty)
        this.wall = new Uint8Array(n);    // 1 = tường (GridLayer.Obstacle)
        this.floorColor = new Int8Array(n); // sàn màu (coloredInGameObstacles): -1 không có
        this.dispAt = new Int16Array(n);  // máy nhả đặt ở ô (GridLayer.CardBox/TowerDispenser)
        for (i = 0; i < n; i++) { this.floorColor[i] = -1; this.dispAt[i] = -1; }
        for (y = 0; y < h; y++) {
            var row = lv.rows[y];
            for (x = 0; x < w; x++) {
                var ch = row.charAt(x);
                if (ch === '.') { this.floor[y * w + x] = 1; }
                else if (ch === '#') { this.floor[y * w + x] = 1; this.wall[y * w + x] = 1; }
            }
        }
        if (lv.floors) {
            for (i = 0; i < lv.floors.length; i++) { this.floorColor[lv.floors[i][1] * w + lv.floors[i][0]] = lv.floors[i][2]; }
        }
        // ---- hố (+ thùng nối sau: ParseCratesAsPieces RVA 0x022B6DA4, GetMinCell RVA 0x022BB918)
        var plist = lv.pieces.slice(0), crates = lv.crates || [], maxId = 0;
        for (i = 0; i < plist.length; i++) { if (plist[i].id > maxId) { maxId = plist[i].id; } }
        for (i = 0; i < crates.length; i++) {
            var cmx = 1e9, cmy = 1e9, seenC = {}, crel = [];
            for (j = 0; j < crates[i].cells.length; j++) {
                if (crates[i].cells[j][0] < cmx) { cmx = crates[i].cells[j][0]; }
                if (crates[i].cells[j][1] < cmy) { cmy = crates[i].cells[j][1]; }
            }
            for (j = 0; j < crates[i].cells.length; j++) {
                var ck = crates[i].cells[j][0] + ',' + crates[i].cells[j][1];
                if (!seenC[ck]) { seenC[ck] = 1; crel.push([crates[i].cells[j][0] - cmx, crates[i].cells[j][1] - cmy]); }
            }
            plist.push({ id: maxId + 1 + i, c: 0, x: cmx, y: cmy, cells: crel, need: 0, isCrate: 1, hits: crates[i].n || 0 });
        }
        var P = plist.length;
        this.P = P; this.P0 = lv.pieces.length;
        this.pid = new Int16Array(P);     // id trong file màn
        this.pc = new Int8Array(P);       // màu ngoài (OuterColor)
        this.need = new Int16Array(P);    // catsRequired (lớp ngoài)
        this.ic = new Int8Array(P);       // màu lớp trong
        this.ineed = new Int16Array(P);   // catsRequiredForInnerLayer
        this.star = new Uint8Array(P);
        this.arrow = new Uint8Array(P);   // MovementConstraint 0 tự do / 1 ngang / 2 dọc
        this.beh = new Uint8Array(P);     // PieceBehaviorType 0 Goal / 1 Stone / 2 Crate
        this.lockC = new Int8Array(P);    // màu khoá (-1 không khoá)
        this.keysNeed = new Int16Array(P);
        this.iceInit = new Int16Array(P);
        this.cells = new Array(P);        // [[dx,dy]..] (Shrinker thay mảng mới)
        this.gates = new Array(P);        // {'lx,ly': mask} hoặc null
        this.area0 = new Int16Array(P);
        // trạng thái đổi được (snapshot)
        this.px = new Int16Array(P); this.py = new Int16Array(P);
        this.got = new Int16Array(P); this.igot = new Int16Array(P);
        this.kgot = new Int16Array(P); this.iprog = new Int16Array(P);
        this.myst = new Int16Array(P); this.rem = new Uint8Array(P);
        this.wait = new Uint8Array(P); this.grp = new Int16Array(P);
        this.shrunk = new Uint8Array(P);
        this.cneed = new Int16Array(P);   // thùng: số búa cần (crateCatsNeededToOpen)
        this.chit = new Int16Array(P);    // thùng: số búa đã đập (RemainingCrateHits = cneed - chit, RVA 0x022CEB6C)
        this.cover = new Int16Array(P);   // hố bị thùng phủ: chỉ số thùng (CoveringCrateId), -1 không
        for (i = 0; i < P; i++) {
            var p = plist[i];
            this.pid[i] = p.id; this.pc[i] = p.c; this.need[i] = p.need;
            this.ic[i] = p.inner ? p.inner[0] : -1; this.ineed[i] = p.inner ? p.inner[1] : 0;
            this.star[i] = p.star ? 1 : 0; this.arrow[i] = p.arrow || 0;
            this.beh[i] = p.stone ? 1 : (p.isCrate ? 2 : 0);
            this.cneed[i] = p.isCrate ? p.hits : 0; this.cover[i] = -1;
            this.lockC[i] = p.lock ? p.lock[0] : -1; this.keysNeed[i] = p.lock ? p.lock[1] : 0;
            this.iceInit[i] = p.ice || 0; this.myst[i] = p.mystery || 0;
            this.cells[i] = p.cells; this.area0[i] = p.cells.length;
            this.gates[i] = null;
            if (p.gates && p.gates.length) {
                this.gates[i] = {};
                for (j = 0; j < p.gates.length; j++) { this.gates[i][p.gates[j][0] + ',' + p.gates[j][1]] = p.gates[j][2]; }
            }
            this.px[i] = p.x; this.py[i] = p.y; this.grp[i] = -1;
        }
        this.byId = {};
        for (i = 0; i < P; i++) { this.byId[this.pid[i]] = i; }
        // nhóm ghép (connectedPieces): mọi thành viên chung một số nhóm
        this.groupMembers = [];
        if (lv.groups) {
            for (i = 0; i < lv.groups.length; i++) {
                var gm = [];
                for (j = 0; j < lv.groups[i].length; j++) {
                    var gi = this.byId[lv.groups[i][j]];
                    if (gi !== undefined) { this.grp[gi] = i; gm.push(gi); }
                }
                this.groupMembers.push(gm);
            }
        }
        // ---- bé trên sân
        var C = lv.cats.length;
        this.C = C;
        this.cx = new Int16Array(C); this.cy = new Int16Array(C); this.cc = new Int8Array(C);
        this.cstar = new Uint8Array(C); this.ckey = new Int8Array(C);
        this.chand = new Uint8Array(C);   // búa (hasHand): nuốt -> thùng gần nhất 1 cú
        this.csc = new Int8Array(C);      // kéo: màu dây cắt (-1 không kéo)
        this.cpin = new Uint8Array(C);    // pinata (meta): vào được mọi hố đi được, không tính tiến độ
        this.calive = new Uint8Array(C);
        this.catCover = new Int16Array(C);   // bé bị thùng phủ: chỉ số thùng, -1 không
        var pinN = 0;
        for (i = 0; i < C; i++) {
            var c = lv.cats[i];
            this.cx[i] = c[0]; this.cy[i] = c[1]; this.cc[i] = c[2];
            this.cstar[i] = c[3] ? 1 : 0; this.ckey[i] = (c.length > 4 && c[4] !== undefined && c[4] !== null) ? c[4] : -1;
            this.chand[i] = c[5] ? 1 : 0; this.csc[i] = (c.length > 6 && c[6] !== undefined && c[6] !== null) ? c[6] : -1;
            this.cpin[i] = c[7] ? 1 : 0; if (c[7]) { pinN++; }
            this.calive[i] = 1; this.catCover[i] = -1;
        }
        // ---- máy nhả
        var D = lv.disp ? lv.disp.length : 0;
        this.D = D;
        this.dx = new Int16Array(D); this.dy = new Int16Array(D); this.dt = new Uint8Array(D); this.df = new Uint8Array(D);
        this.dq = new Array(D);           // hàng bé: [{c, star, key}]
        this.dhead = new Int16Array(D);   // chỉ số bé đầu hàng (đã nhả = dhead phần tử đầu)
        this.dtake = new Array(D);        // cờ đã lấy giữa hàng (Magnet TryTakeFirstMatch) - null khi chưa có
        this.trig = new Array(n);         // ô -> [chỉ số máy nhả kích hoạt ở ô đó]
        for (i = 0; i < D; i++) {
            var d = lv.disp[i];
            this.dx[i] = d.x; this.dy[i] = d.y; this.dt[i] = d.t || 1; this.df[i] = d.f || 0;
            var q = [];
            for (j = 0; j < d.q.length; j++) {
                var e = d.q[j];
                if (typeof e === 'number') { q.push({ c: e, star: 0, key: -1, hand: 0, sc: -1 }); }
                else {
                    q.push({ c: e[0], star: e[1] ? 1 : 0, key: (e.length > 2 && e[2] !== null ? e[2] : -1), hand: e[3] ? 1 : 0,
                        sc: (e.length > 4 && e[4] !== null ? e[4] : -1) });
                }
            }
            this.dq[i] = q;
            this.dtake[i] = null;
            this.dispAt[d.y * w + d.x] = i;
        }
        this.buildTriggers();
        // ---- lưới chiếm chỗ
        this.catAt = new Int16Array(n);
        this.pieceAt = new Int16Array(n);
        for (i = 0; i < n; i++) { this.catAt[i] = -1; this.pieceAt[i] = -1; }
        for (i = 0; i < C; i++) { this.catAt[this.cy[i] * w + this.cx[i]] = i; }
        for (i = 0; i < P; i++) { this.reg(i); }   // thùng nằm cuối danh sách: ghi đè ô của hố / bé nó phủ
        // BuildCrateCoverage RVA 0x022BFF08: thùng theo thứ tự; hố (không phải thùng) có BẤT KỲ ô nào trong thùng, bé đứng trong thùng
        for (i = this.P0; i < P; i++) {
            var cset = {}, cs2 = this.cells[i];
            for (j = 0; j < cs2.length; j++) { cset[(this.py[i] + cs2[j][1]) * w + this.px[i] + cs2[j][0]] = 1; }
            for (j = 0; j < this.P0; j++) {
                if (this.cover[j] >= 0) { continue; }
                var cs3 = this.cells[j], kk;
                for (kk = 0; kk < cs3.length; kk++) {
                    if (cset[(this.py[j] + cs3[kk][1]) * w + this.px[j] + cs3[kk][0]]) { this.cover[j] = i; break; }
                }
            }
            for (j = 0; j < C; j++) { if (this.catCover[j] < 0 && cset[this.cy[j] * w + this.cx[j]]) { this.catCover[j] = i; } }
        }
        // ---- dây (ParseRopes RVA 0x022B87F4, RopeModel), rào (ParseBarricades RVA 0x022B8BD0, BarricadeModel), gai đếm ngược
        // (ParseCountdownGates RVA 0x022B904C, CountdownGateModel) - mảng còn lại (ropeLeft / barLeft / gateLeft) là trạng thái
        var ropes = lv.ropes || [], bars = lv.bars || [], spikes = lv.spikes || [];
        this.R = ropes.length; this.ropeC = new Int8Array(this.R); this.ropeLeft = new Int16Array(this.R); this.ropeCells = [];
        for (i = 0; i < this.R; i++) {
            this.ropeC[i] = ropes[i].c; this.ropeLeft[i] = ropes[i].n;
            var rc = [];
            for (j = 0; j < ropes[i].cells.length; j++) { rc.push(ropes[i].cells[j][1] * w + ropes[i].cells[j][0]); }
            this.ropeCells.push(rc);
        }
        this.BR = bars.length; this.barX = new Int16Array(this.BR); this.barY = new Int16Array(this.BR);
        this.barD = new Uint8Array(this.BR); this.barLeft = new Int16Array(this.BR);
        for (i = 0; i < this.BR; i++) { this.barX[i] = bars[i].x; this.barY[i] = bars[i].y; this.barD[i] = bars[i].d; this.barLeft[i] = bars[i].n; }
        this.G = spikes.length; this.gateLeft = new Int16Array(this.G); this.gateCells = [];
        this.spikeOf = new Int16Array(n); this.spikeUp = new Uint8Array(n);
        for (i = 0; i < n; i++) { this.spikeOf[i] = -1; }
        for (i = 0; i < this.G; i++) {
            this.gateLeft[i] = spikes[i].n;
            var gc = [];
            for (j = 0; j < spikes[i].cells.length; j++) {
                var gn = spikes[i].cells[j][1] * w + spikes[i].cells[j][0];
                gc.push(gn); this.spikeOf[gn] = i;
            }
            this.gateCells.push(gc);
            // raisedCells chỉ có tác dụng khi count = 0 lúc nạp (IsRaisedCell: Count < 1 và ô trong _raisedCells)
            for (j = 0; spikes[i].up && j < spikes[i].up.length; j++) { this.spikeUp[spikes[i].up[j][1] * w + spikes[i].up[j][0]] = 1; }
        }
        this.adBlock = new Uint8Array(n);   // ô booster QC trong bàn (runtime, chặn khay) - spawnAdBlocks / clearAdBlocks
        this.adN = 0; this.adReward = null;
        this.opened = new Uint8Array(n);    // ô đã mở bằng QC map hole (thành sân chơi được)
        this.xblock = new Uint8Array(n);    // ô bị chặn thêm: 1 dây, 2 rào, 4 gai dựng, 8 ô QC (refreshBlock)
        this.refreshRaised(true);
        this.refreshBlock();
        // ---- khác
        this.pending = [];        // hàng chờ nhả máy (PendingDispenserCollectRequest)
        this.ev = [];
        this.colorDoneMask = 0;
        this.won = false;
        this.batch = 0; this.batchCount = 0;
        this._mv = new Uint8Array(P);     // đánh dấu nhóm đang đi (movingSet), dùng lại
        this._grpTmp = [];
        this.eaten = 0;                   // tổng bé đã nuốt (không tính pinata)
        this.pinataGot = 0;               // CollectedPinataCount
        this.totalCats = C - pinN;
        for (i = 0; i < D; i++) { this.totalCats += this.dq[i].length; }
        this.steps = 0;                   // số bước lưới thành công
    }

    var B = Board.prototype;

    // ======== lưới
    B.cell = function (x, y) { return (x < 0 || y < 0 || x >= this.w || y >= this.h) ? -1 : y * this.w + x; };
    B.reg = function (i) {
        var cs = this.cells[i], k, n;
        for (k = 0; k < cs.length; k++) {
            n = (this.py[i] + cs[k][1]) * this.w + this.px[i] + cs[k][0];
            this.pieceAt[n] = i;
        }
    };
    B.unreg = function (i) {
        var cs = this.cells[i], k, n;
        for (k = 0; k < cs.length; k++) {
            n = (this.py[i] + cs[k][1]) * this.w + this.px[i] + cs[k][0];
            if (this.pieceAt[n] === i) { this.pieceAt[n] = -1; }
        }
    };
    // BuildDispenserTriggers: CardBox = ô trước mặt theo hướng; Tower = 4 ô kề (GetDispenserTriggerOffsets RVA 0x022C9650)
    B.buildTriggers = function () {
        var i, k, offs, tx, ty, c;
        for (i = 0; i < this.n; i++) { this.trig[i] = null; }
        for (i = 0; i < this.D; i++) {
            offs = this.dt[i] === 2 ? HBTune.TOWER_OFFS : [DIRS[this.df[i]]];
            for (k = 0; k < offs.length; k++) {
                tx = this.dx[i] + offs[k][0]; ty = this.dy[i] + offs[k][1];
                c = this.cell(tx, ty);
                if (c < 0) { continue; }
                if (!this.trig[c]) { this.trig[c] = []; }
                this.trig[c].push(i);
            }
        }
    };

    // ======== thuộc tính hố (PieceModel)
    B.alive = function (i) { return this.rem[i] === 0; };
    B.locked = function (i) { return this.lockC[i] >= 0 && this.keysNeed[i] - this.kgot[i] > 0; };   // get_IsLocked RVA 0x022CE9EC
    B.frozen = function (i) { return this.iceInit[i] > 0 && this.iceInit[i] - this.iprog[i] > 0; }; // get_IsFrozen
    B.covered = function (i) { return this.cover[i] >= 0; };   // get_IsCoveredByCrate: CoveringCrateId > 0
    B.crateLeft = function (i) { return this.beh[i] !== 2 ? 0 : Math.max(0, this.cneed[i] - this.chit[i]); };   // RemainingCrateHits
    // get_CanMove RVA 0x022CE98C: không phải thùng, không bị phủ, hết khoá, hết băng (bí ẩn VẪN đi được)
    B.canMove = function (i) {
        return this.beh[i] !== 2 && !this.covered(i) && !this.locked(i) && !this.frozen(i);
    };
    B.innerActive = function (i) { return this.beh[i] === 0 && this.ineed[i] > 0 && this.igot[i] < this.ineed[i]; };
    B.color = function (i) { return this.innerActive(i) ? this.ic[i] : this.pc[i]; };           // get_Color RVA 0x022CE7B0
    // get_CanAcceptCats RVA 0x022CEA10
    B.canAcceptCats = function (i) {
        return this.beh[i] === 0 && !this.covered(i) && !this.locked(i) && !this.frozen(i) && this.myst[i] < 1;
    };
    // get_RemainingCats RVA 0x022CE8C0 (lớp hiện tại)
    B.remaining = function (i) {
        if (this.beh[i] !== 0) { return 0; }
        var r = this.innerActive(i) ? this.ineed[i] - this.igot[i] : this.need[i] - this.got[i];
        return r > 0 ? r : 0;
    };
    B.requiredNow = function (i) { return this.beh[i] !== 0 ? 0 : (this.innerActive(i) ? this.ineed[i] : this.need[i]); };
    B.consumedNow = function (i) { return this.beh[i] !== 0 ? 0 : (this.innerActive(i) ? this.igot[i] : this.got[i]); };
    // get_IsComplete RVA 0x022CEE10
    B.isComplete = function (i) {
        return this.beh[i] === 0 && this.myst[i] < 1 && (this.ineed[i] <= 0 || this.igot[i] >= this.ineed[i]) &&
            this.got[i] >= this.need[i];
    };
    B.area = function (i) { return this.cells[i].length; };
    // CanAcceptCatAtLocal RVA 0x022CF3E0 (rương xu chưa dùng). Hố chưa xong + không chờ tách lớp, rồi:
    //   pinata: hố chưa bị xoá, không phải thùng, không bị phủ, hết khoá, hết băng (KHÔNG xét màu / sao / bí ẩn / đá);
    //   bé thường: CanAcceptCats + cùng màu hiện tại + cùng sao.
    B.canAcceptCat = function (i, catColor, catStar, pin) {
        var open = this.beh[i] !== 0 || this.myst[i] > 0 || this.innerActive(i) || this.got[i] < this.need[i];
        if (!open || this.wait[i]) { return false; }
        if (pin) { return !this.rem[i] && this.beh[i] !== 2 && !this.covered(i) && !this.locked(i) && !this.frozen(i); }
        if (this.myst[i] >= 1 || !this.canAcceptCats(i)) { return false; }
        return catColor === this.color(i) && (catStar ? 1 : 0) === this.star[i];
    };
    // IsCatGateBlocked RVA 0x022CF560: hướng đi x>0 Right(2), x<0 Left(8), y<0 Top(1), y>0 Bottom(4)
    B.gateBlocked = function (i, lx, ly, ddx, ddy) {
        var g = this.gates[i];
        if (!g) { return false; }
        var m = g[lx + ',' + ly];
        if (!m) { return false; }
        var bit = ddx > 0 ? 2 : (ddx < 0 ? 8 : (ddy < 0 ? 1 : 4));
        return (m & bit) !== 0;
    };
    // IsDirectionAllowed RVA 0x022CF62C
    B.dirAllowed = function (i, ddx, ddy) {
        if (!this.canMove(i)) { return false; }
        if (this.arrow[i] === 2) { return ddx === 0; }
        if (this.arrow[i] === 1) { return ddy === 0; }
        return true;
    };

    // ======== nhóm ghép (CollectMoveGroupPieces RVA 0x022C1588): hố ghép đi chung cả nhóm còn sống
    B.moveGroup = function (i, out) {
        out.length = 0;
        if (this.grp[i] < 0) { out.push(i); return out; }
        var m = this.groupMembers[this.grp[i]], k;
        for (k = 0; k < m.length; k++) { if (this.rem[m[k]] === 0 && this.grp[m[k]] === this.grp[i]) { out.push(m[k]); } }
        return out;
    };

    // ======== CanOccupy (MvpLevelRuntime.CanOccupy_1 RVA 0x022C2C00) - đúng thứ tự kiểm của gốc:
    // ngoài lưới -> không phải sân -> PieceLock (ô QC trong bàn, xem spawnAdBlocks) -> sàn màu (đá luôn chặn) -> tường
    // -> gai đã dựng -> dây / rào (IsBlockedByActiveRopeOrBarricade RVA 0x022C9A24) -> máy nhả -> hố khác ngoài nhóm (gồm thùng
    // và hố bị phủ) -> bé (cửa một chiều chặn / hố không nhận được bé đó)
    B.canOccupy = function (i, pvx, pvy, ddx, ddy, mv) {
        var cs = this.cells[i], k, x, y, n, q, c, fc;
        for (k = 0; k < cs.length; k++) {
            x = pvx + cs[k][0]; y = pvy + cs[k][1];
            if (x < 0 || y < 0 || x >= this.w || y >= this.h) { return false; }
            n = y * this.w + x;
            if (!this.floor[n] && !this.opened[n]) { return false; }
            if (this.xblock[n]) { return false; }   // gồm ô QC (PieceLock) - các lớp chặn khác cũng chỉ trả false nên gộp sớm
            fc = this.floorColor[n];
            if (fc >= 0 && (this.beh[i] === 1 || this.color(i) !== fc)) { return false; }
            if (this.wall[n] && !this.opened[n]) { return false; }
            if (this.dispAt[n] >= 0) { return false; }
            q = this.pieceAt[n];
            if (q >= 0 && q !== i && !(mv && mv[q])) { return false; }
            c = this.catAt[n];
            if (c >= 0) {
                if (this.gateBlocked(i, cs[k][0], cs[k][1], ddx, ddy)) { return false; }
                if (!this.canAcceptCat(i, this.cc[c], this.cstar[c], this.cpin[c])) { return false; }
            }
        }
        return true;
    };
    B.extraBlocked = function (n) { return this.xblock[n] !== 0; };
    // BarricadeRule.GetStep RVA 0x022B4EB8: Up -> (0,+1), Right -> (1,0), Down -> (0,-1), Left -> (-1,0) (NGƯỢC máy nhả)
    var BAR_STEP = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    // ô bị chặn thêm, tính lại sau mỗi lần dây / rào / gai / ô QC đổi:
    //   dây: ô thuộc cells khi còn nấc (RopeModel.Contains RVA 0x022CE594 - JS bỏ độ trễ hoạt cảnh gỡ dây);
    //   rào: ô điều khiển LUÔN chặn (kể cả hết), cộng ô position + k x bước với 1 <= k <= còn lại (BarricadeModel.Contains
    //   RVA 0x022CE6E8 - JS cho BlockingCount = Remaining ngay, gốc đuổi theo sau hoạt cảnh);
    //   gai: IsBlockedCell RVA 0x022D1AF0 = ô thuộc dải, dải hết lượt (Count < 1) và ô đã dựng.
    B.refreshBlock = function () {
        var xb = this.xblock, i, k, n, x, y, st;
        for (i = 0; i < this.n; i++) { xb[i] = this.adBlock[i] ? 8 : 0; }
        for (i = 0; i < this.R; i++) {
            if (this.ropeLeft[i] > 0) { for (k = 0; k < this.ropeCells[i].length; k++) { xb[this.ropeCells[i][k]] |= 1; } }
        }
        for (i = 0; i < this.BR; i++) {
            st = BAR_STEP[this.barD[i]];
            for (k = 0; k <= this.barLeft[i]; k++) {
                x = this.barX[i] + st[0] * k; y = this.barY[i] + st[1] * k;
                n = this.cell(x, y);
                if (n >= 0) { xb[n] |= 2; }
            }
        }
        for (i = 0; i < this.G; i++) {
            if (this.gateLeft[i] >= 1) { continue; }
            for (k = 0; k < this.gateCells[i].length; k++) { n = this.gateCells[i][k]; if (this.spikeUp[n]) { xb[n] |= 4; } }
        }
    };
    // CountdownGateModel.RefreshRaisedCells RVA 0x022D2C08: dải hết lượt -> mọi ô gai chưa dựng mà KHÔNG có hố / bé thì dựng
    // (IsCellOccupied RVA 0x022D2E1C). Hố đang đứng trên dải không bị đâm: ô dưới nó dựng khi nó rời đi.
    B.refreshRaised = function (silent) {
        var i, k, n, up = null, any = false;
        for (i = 0; i < this.G; i++) {
            if (this.gateLeft[i] >= 1) { continue; }
            for (k = 0; k < this.gateCells[i].length; k++) {
                n = this.gateCells[i][k];
                if (this.spikeUp[n] || this.pieceAt[n] >= 0 || this.catAt[n] >= 0) { continue; }
                this.spikeUp[n] = 1; any = true;
                if (!silent && this.opts.events) { if (!up) { up = []; } up.push(n % this.w, Math.floor(n / this.w)); }
            }
        }
        if (any && this.xblock) { this.refreshBlock(); }
        if (up) { this.ev.push({ t: 'spikeUp', cells: up }); }
    };
    // MvpCountdownGateController.NotifyPiecesMoved RVA 0x022D1D1C -> TrackPassedCells RVA 0x022D29A4: dải còn lượt, nhóm CHẠM dải
    // ở vị trí cũ mà KHÔNG còn ô nào trên dải ở vị trí mới -> -1 (mỗi dải tối đa 1 lần / bước). Rồi dựng gai (trước khi nuốt).
    B.gatesMoved = function (g, ddx, ddy) {
        if (!this.G) { return; }
        var i, a, k, cs, oldT, newT, n, ch = false;
        for (i = 0; i < this.G; i++) {
            if (this.gateLeft[i] < 1) { continue; }
            oldT = false; newT = false;
            for (a = 0; a < g.length; a++) {
                cs = this.cells[g[a]];
                for (k = 0; k < cs.length; k++) {
                    n = (this.py[g[a]] + cs[k][1]) * this.w + this.px[g[a]] + cs[k][0];
                    if (this.spikeOf[n] === i) { newT = true; }
                    n = (this.py[g[a]] - ddy + cs[k][1]) * this.w + this.px[g[a]] - ddx + cs[k][0];
                    if (this.spikeOf[n] === i) { oldT = true; }
                }
            }
            if (oldT && !newT) {
                this.gateLeft[i]--; ch = true;
                if (this.opts.events) { this.ev.push({ t: 'spike', g: i, left: this.gateLeft[i] }); }
            }
        }
        this.refreshRaised(false);   // RefreshPendingRaisedCellsSilently sau MỌI NotifyPiecesMoved (ô vừa rời trên dải hết lượt)
    };
    // TrackRemovedPieceGates RVA 0x022D21D4: hố biến mất (đầy / thùng vỡ) mà có ô trên dải -> dải -1. Gốc dựng gai sau hoạt cảnh
    // hố biến mất (NotifyPieceRemovedVisualFinished RVA 0x022D22B4); lõi JS dựng ngay sau khi gỡ hố.
    B.gatesRemoved = function (i) {
        if (!this.G) { return false; }
        var g, k, cs = this.cells[i], n, ch = false;
        for (g = 0; g < this.G; g++) {
            if (this.gateLeft[g] < 1) { continue; }
            for (k = 0; k < cs.length; k++) {
                n = (this.py[i] + cs[k][1]) * this.w + this.px[i] + cs[k][0];
                if (this.spikeOf[n] === g) {
                    this.gateLeft[g]--; ch = true;
                    if (this.opts.events) { this.ev.push({ t: 'spike', g: g, left: this.gateLeft[g] }); }
                    break;
                }
            }
        }
        return ch;
    };

    // ======== ô QC "búa" trong bàn = hệ MAP HOLE của gốc (MvpPieceLockController, runtime - KHÔNG có trong file màn).
    // Gốc: ô KHOÁ = ô trong hình chữ nhật bao các ô chơi được (bỏ máy nhả) mà không chơi được (tường / khe khuyết)
    // (NormalizeBlankCells RVA 0x022FA008, TryBuildPlayableBoundingRect RVA 0x022FC24C, IsAllowedPieceLockCell RVA 0x022FD220) -
    // xem mapHoleCells(). Hiện khi nghĩ lâu (luật ở sổ tay), CHẶN khay (lớp PieceLock của CanOccupy_1), xem 1 QC rewarded
    // ("map_hole") là mở MỌI ô khoá cùng lúc (OnLockClicked RVA 0x0230006C, UnlockBlankCells RVA 0x023004FC): ô thành sân chơi được.
    // Gốc không tặng booster (DailyFirstAdBonus tắt cứng). Lõi nhận cả ô sân trống (chặn cho tới khi dọn).
    // cells: [[x, y]..] - nhận ô trong bàn, không máy nhả / hố / bé; reward (tuỳ UI) trả lại ở clearAdBlocks. Trả số ô đặt được.
    B.spawnAdBlocks = function (cells, reward) {
        var k, n, put = [];
        for (k = 0; k < cells.length; k++) {
            n = this.cell(cells[k][0], cells[k][1]);
            if (n < 0 || this.dispAt[n] >= 0 || this.pieceAt[n] >= 0 || this.catAt[n] >= 0 || this.adBlock[n]) { continue; }
            if ((this.floor[n] && !this.wall[n]) && (this.xblock[n] || this.spikeOf[n] >= 0)) { continue; }
            this.adBlock[n] = 1; this.adN++; put.push(cells[k][0], cells[k][1]);
        }
        if (reward) { this.adReward = reward; }
        if (put.length) {
            this.refreshBlock();
            if (this.opts.events) { this.ev.push({ t: 'adBlock', cells: put }); }
        }
        return put.length / 2;
    };
    // xem xong 1 QC: mở MỌI ô khoá (ô thành sân chơi được, kể cả ô vốn là tường / khe); trả phần thưởng gắn lúc spawn hoặc []
    B.clearAdBlocks = function () {
        var k, any = false, out = [];
        for (k = 0; k < this.n; k++) {
            if (this.adBlock[k]) { this.adBlock[k] = 0; this.opened[k] = 1; any = true; out.push(k % this.w, Math.floor(k / this.w)); }
        }
        if (!any) { return []; }
        this.adN = 0;
        this.refreshBlock();
        this.refreshRaised(false);
        if (this.opts.events) { this.ev.push({ t: 'adClear', cells: out }); }
        var r = this.adReward || [];
        this.adReward = null;
        return r.slice(0);
    };
    B.adBlockCount = function () { return this.adN; };
    // Ô "map hole" (ô búa + icon QC trong ảnh lan6 / lan9) = Ô BÀN BỊ KHOÁ, không phải vật đặt lên ô trống:
    // MvpPieceLockController (MapHoleBoardMode RVA ResolveMapHoleMode 0x022FA74C, IsAllowedPieceLockCell 0x022FD220).
    //  mode 2 Rectangle (mặc định): mọi ô KHÔNG chơi được trong hình chữ nhật bao các ô chơi được, trừ ô máy nhả (khía mép,
    //    lỗ trong - màn 24: 4 ô mép trái / phải);
    //  mode 1 CloseFence: chỉ ô không chơi được mà KHÔNG nối ra ngoài bàn (lỗ kín bên trong; loang từ mép = OutsideFence).
    // Không có trong file màn (iOS 1-500 không có mapHole / pieceLockBlankCells): A/B gán lúc chạy. Bật ở màn chính (không
    // Journey: IsMapHoleFeatureEnabled trả false khi GamePlayType 1 -> J6 = màn 24 thấy ô KHUYẾT), sau khi đã xem >= 3 QC thưởng
    // (CanUpdateDelayedBoardModeTrigger 0x022FD598), có >= 1 lần kéo, đứng yên 10 s (UpdateDelayedBoardModeTrigger 0x022F9A60)
    // -> hiện GIỮA ván (màn 26: dải 3 ô); 1 lần / lượt; đã hiện thì lưu theo màn (PersistLockedMapHole) -> chơi lại hiện từ đầu.
    // 1 QC "map_hole" mở TẤT CẢ ô -> thành ô sân thường; không cho booster. Trả [[x, y]..] (rỗng = bàn kín, gốc bỏ qua).
    B.mapHoleCells = function (mode) {
        var x, y, n, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, out = [], k, q, out2, seen;
        for (n = 0; n < this.n; n++) {
            if (this.playable(n)) {
                x = n % this.w; y = Math.floor(n / this.w);
                if (x < x0) { x0 = x; } if (x > x1) { x1 = x; } if (y < y0) { y0 = y; } if (y > y1) { y1 = y; }
            }
        }
        for (y = y0; y <= y1; y++) {
            for (x = x0; x <= x1; x++) {
                n = y * this.w + x;
                if (!this.playable(n) && this.dispAt[n] < 0 && !this.adBlock[n]) { out.push([x, y]); }
            }
        }
        if (mode !== 1) { return out; }
        // CloseFence: loang ô không chơi được từ mép lưới (BuildOutsideFenceCells), giữ ô không bị loang tới
        seen = new Uint8Array(this.n); q = [];
        for (n = 0; n < this.n; n++) {
            x = n % this.w; y = Math.floor(n / this.w);
            if ((x === 0 || y === 0 || x === this.w - 1 || y === this.h - 1) && !this.playable(n)) { seen[n] = 1; q.push(n); }
        }
        for (k = 0; k < q.length; k++) {
            x = q[k] % this.w; y = Math.floor(q[k] / this.w);
            var nb = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]], j;
            for (j = 0; j < 4; j++) {
                if (nb[j][0] < 0 || nb[j][1] < 0 || nb[j][0] >= this.w || nb[j][1] >= this.h) { continue; }
                n = nb[j][1] * this.w + nb[j][0];
                if (!seen[n] && !this.playable(n)) { seen[n] = 1; q.push(n); }
            }
        }
        out2 = [];
        for (k = 0; k < out.length; k++) { if (!seen[out[k][1] * this.w + out[k][0]]) { out2.push(out[k]); } }
        return out2;
    };
    // tên rõ nghĩa cho UI: khoá ô map hole (mode 1 / 2) -> số ô khoá; mở bằng QC -> [] (gốc không cho booster)
    B.lockMapHole = function (mode) { return this.spawnAdBlocks(this.mapHoleCells(mode)); };
    B.unlockMapHole = function () { return this.clearAdBlocks(); };
    B.playable = function (n) { return (this.floor[n] && !this.wall[n]) || this.opened[n] === 1; };
    // ô trống có thể đặt ô QC / pinata: ô sân không tường, không máy nhả, không hố, không bé, không dây / rào / gai (GetEmptyCells
    // RVA 0x024168F0 của PinataController dùng đúng bộ loại trừ này)
    B.emptyCells = function () {
        var out = [], k;
        for (k = 0; k < this.n; k++) {
            if (this.playable(k) && this.dispAt[k] < 0 && this.pieceAt[k] < 0 && this.catAt[k] < 0 && !this.xblock[k] &&
                this.spikeOf[k] < 0) { out.push([k % this.w, Math.floor(k / this.w)]); }
        }
        return out;
    };

    // ======== bước lưới
    // CanMovePieceOneStep RVA 0x022C219C
    B.canStep = function (i, ddx, ddy) {
        if (this.rem[i] || (ddx === 0 && ddy === 0)) { return false; }
        if (!this.canMove(i) || !this.dirAllowed(i, ddx, ddy)) { return false; }
        var g = this.moveGroup(i, this._grpTmp), k, ok = true;
        if (!g.length) { return false; }
        for (k = 0; k < g.length; k++) {
            if (this.rem[g[k]] || this.locked(g[k]) || !this.dirAllowed(g[k], ddx, ddy)) { return false; }
        }
        for (k = 0; k < g.length; k++) { this._mv[g[k]] = 1; }
        for (k = 0; k < g.length && ok; k++) {
            if (!this.canOccupy(g[k], this.px[g[k]] + ddx, this.py[g[k]] + ddy, ddx, ddy, this._mv)) { ok = false; }
        }
        for (k = 0; k < g.length; k++) { this._mv[g[k]] = 0; }
        return ok;
    };
    // TryMovePieceOneStep RVA 0x022C1444 -> MovePiecesOneStep RVA 0x022C23A8
    B.tryStep = function (i, ddx, ddy) {
        if (!this.canStep(i, ddx, ddy)) { return false; }
        var g = this.moveGroup(i, []), k;
        for (k = 0; k < g.length; k++) { this.unreg(g[k]); }
        for (k = 0; k < g.length; k++) { this.px[g[k]] += ddx; this.py[g[k]] += ddy; this.reg(g[k]); }
        this.steps++;
        this.beginBatch();
        if (this.opts.events) {
            for (k = 0; k < g.length; k++) {
                this.ev.push({ t: 'move', p: g[k], x: this.px[g[k]], y: this.py[g[k]], dx: ddx, dy: ddy });
            }
        }
        this.gatesMoved(g, ddx, ddy);   // gai đếm ngược: trước khi nuốt (MovePiecesOneStep RVA 0x022C23A8)
        for (k = 0; k < g.length; k++) { if (!this.rem[g[k]]) { this.collectUnder(g[k], ddx, ddy); } }
        this.endBatch();
        if (this.opts.immediateDispenser) { this.flushPending(); }
        return true;
    };
    B.beginBatch = function () { if (this.batch === 0) { this.batchCount = 0; } this.batch++; };
    B.endBatch = function () {
        if (this.batch > 0) {
            this.batch--;
            if (this.batch === 0 && this.batchCount > 0 && this.opts.events) { this.ev.push({ t: 'batch', n: this.batchCount }); }
        }
    };

    // CollectCatsUnderPiece RVA 0x022C6D18: từng ô của hố theo thứ tự footprint: bé trên sân (nếu nhận được) rồi máy nhả
    B.collectUnder = function (i, ddx, ddy) {
        var cs = this.cells[i], k, n, c, lx, ly;
        for (k = 0; k < cs.length; k++) {
            if (this.rem[i]) { return; }
            cs = this.cells[i];
            if (k >= cs.length) { return; }
            lx = cs[k][0]; ly = cs[k][1];
            n = (this.py[i] + ly) * this.w + this.px[i] + lx;
            c = this.catAt[n];
            if (c >= 0) {
                if (!this.canAcceptCat(i, this.cc[c], this.cstar[c], this.cpin[c])) { continue; }   // không nhận được: bỏ máy nhả ô này
                this.finalize(i, c, n, true, -1, -1);
            }
            this.collectFromDispenser(i, n, lx, ly);
        }
    };

    // ======== máy nhả
    B.dHead = function (d) {
        var q = this.dq[d], k = this.dhead[d];
        if (this.dtake[d]) { while (k < q.length && this.dtake[d][k]) { k++; } }
        return k < q.length ? k : -1;
    };
    B.dLeft = function (d) {
        var q = this.dq[d], k, s = 0;
        for (k = this.dhead[d]; k < q.length; k++) { if (!(this.dtake[d] && this.dtake[d][k])) { s++; } }
        return s;
    };
    // TryPeekCollectableDispenserCat RVA 0x022C7BC8: hố nhận được bé đầu hàng và cửa một chiều không chặn
    // (hướng vào = vị trí máy - ô hố)
    B.peekOk = function (i, lx, ly, d) {
        var k = this.dHead(d);
        if (k < 0 || this.rem[i]) { return false; }
        var e = this.dq[d][k];
        if (!this.canAcceptCat(i, e.c, e.star)) { return false; }
        var cx = this.px[i] + lx, cy = this.py[i] + ly;
        return !this.gateBlocked(i, lx, ly, this.dx[d] - cx, this.dy[d] - cy);
    };
    B.hasPending = function (d) {
        var k;
        for (k = 0; k < this.pending.length; k++) { if (this.pending[k].d === d) { return true; } }
        return false;
    };
    B.enqueuePending = function (i, n, lx, ly, d) {
        this.pending.push({ p: i, n: n, lx: lx, ly: ly, d: d });
        if (this.opts.events) { this.ev.push({ t: 'pending', p: i, d: d }); }
    };
    // TryCollectFromDispenser RVA 0x022C71D0
    B.collectFromDispenser = function (i, n, lx, ly) {
        var tl = this.trig[n], k, d;
        if (!tl) { return; }
        for (k = 0; k < tl.length; k++) {
            if (this.rem[i]) { return; }
            d = tl[k];
            if (this.hasPending(d)) { continue; }
            if (!this.opts.canProcessImmediate || this.opts.canProcessImmediate(d)) {
                this.collectSingle(i, n, lx, ly, d, true);
            } else {
                this.enqueuePending(i, n, lx, ly, d);
            }
        }
    };
    // TryCollectSingleFromDispenser RVA 0x022C4B1C: nhả MỘT bé; còn hợp thì xếp hàng chờ (gốc nhả tiếp sau hoạt cảnh
    // >= 0.5 s - MvpDispenserViewBase.CardBoxQueueAdvanceMinDurationSeconds), không thì tìm hố kề khác
    B.collectSingle = function (i, n, lx, ly, d, follow) {
        if (this.rem[i] || !this.peekOk(i, lx, ly, d)) { return false; }
        var k = this.dHead(d), e = this.dq[d][k];
        this.dhead[d] = k + 1;
        this.finalize(i, -1, n, false, d, k, e);
        if (follow) {
            if (!this.rem[i] && this.peekOk(i, lx, ly, d)) { this.enqueuePending(i, n, lx, ly, d); }
            else { this.enqueueBestAdjacent(d); }
        }
        return true;
    };
    // TryEnqueueBestAdjacentDispenserCollect RVA 0x022C4A94 + TryFindBestAdjacentDispenserCollect RVA 0x022C92BC:
    // trong các ô kích hoạt của máy, hố nhận được bé đầu hàng mà còn thiếu ÍT NHẤT (hoà: id nhỏ)
    B.enqueueBestAdjacent = function (d) {
        if (this.hasPending(d) || this.dHead(d) < 0) { return false; }
        var offs = this.dt[d] === 2 ? HBTune.TOWER_OFFS : [DIRS[this.df[d]]], k, n, q, lx, ly, r;
        var best = -1, bestR = 0x7fffffff, bn = -1, blx = 0, bly = 0;
        for (k = 0; k < offs.length; k++) {
            n = this.cell(this.dx[d] + offs[k][0], this.dy[d] + offs[k][1]);
            if (n < 0) { continue; }
            q = this.pieceAt[n];
            if (q < 0 || this.rem[q]) { continue; }
            lx = (n % this.w) - this.px[q]; ly = Math.floor(n / this.w) - this.py[q];
            if (!this.peekOk(q, lx, ly, d)) { continue; }
            r = this.remaining(q);
            if (best >= 0 && (r > bestR || (r === bestR && this.pid[q] >= this.pid[best]))) { continue; }
            best = q; bestR = r; bn = n; blx = lx; bly = ly;
        }
        if (best < 0) { return false; }
        this.enqueuePending(best, bn, blx, bly, d);
        return true;
    };
    // EnqueueAdjacentDispenserCollectsForPiece RVA 0x022C9034: hố vừa mở khoá / tan băng / lộ / xong lớp trong
    B.enqueueAdjacentForPiece = function (i) {
        if (this.rem[i]) { return; }
        var cs = this.cells[i], k, n, tl, m, d;
        for (k = 0; k < cs.length; k++) {
            n = (this.py[i] + cs[k][1]) * this.w + this.px[i] + cs[k][0];
            tl = this.trig[n];
            if (!tl) { continue; }
            for (m = 0; m < tl.length; m++) {
                d = tl[m];
                if (!this.hasPending(d) && this.peekOk(i, cs[k][0], cs[k][1], d)) { this.enqueuePending(i, n, cs[k][0], cs[k][1], d); }
            }
        }
    };
    // TryProcessNextPendingDispenserCollect RVA 0x022C4808 (+ IsPendingDispenserCollectRequestStillValid RVA 0x022C496C)
    // view gọi mỗi lần hoạt cảnh hàng máy nhả xong (>= 0.5 s); immediateDispenser thì lõi tự gọi tới khi rỗng.
    B.processPending = function (canProcess) {
        var cnt = this.pending.length, r, ok;
        while (cnt-- > 0 && this.pending.length) {
            r = this.pending.shift();
            if (this.pendingValid(r)) {
                if (canProcess && !canProcess(r.d)) { this.pending.push(r); continue; }
                this.beginBatch();
                ok = this.collectSingle(r.p, r.n, r.lx, r.ly, r.d, true);
                this.endBatch();
                return ok;
            }
            this.enqueueBestAdjacent(r.d);
        }
        return false;
    };
    B.pendingValid = function (r) {
        if (this.rem[r.p]) { return false; }
        if (this.px[r.p] + r.lx + (this.py[r.p] + r.ly) * this.w !== r.n) { return false; }
        var tl = this.trig[r.n];
        if (!tl || tl.indexOf(r.d) < 0) { return false; }
        return this.peekOk(r.p, r.lx, r.ly, r.d);
    };
    B.flushPending = function () {
        var guard = 10000;
        while (this.pending.length && guard-- > 0) {
            if (!this.processPending(null) && !this.pending.length) { break; }
        }
    };

    // ======== nuốt bé: FinalizeCatCollect RVA 0x022C6F60 (booster: FinalizeCatCollectForTool RVA 0x022CB2..., cùng tác dụng phụ)
    // thứ tự tác dụng phụ: chìa -> búa (thùng) -> kéo (dây) -> rào -> tiến độ lớp trong -> hố đầy thì gỡ
    // n = ô tính là chỗ nuốt (ô của hố; booster: ResolveToolConsumeCellForSequence) - dùng để tìm hố khoá gần nhất
    B.finalize = function (i, c, n, fromBoard, d, qi, qe) {
        var color, cstar, ckey, hand, sc, pin = 0;
        if (fromBoard) {
            color = this.cc[c]; cstar = this.cstar[c]; ckey = this.ckey[c]; hand = this.chand[c]; sc = this.csc[c]; pin = this.cpin[c];
            this.calive[c] = 0;
            this.catAt[this.cy[c] * this.w + this.cx[c]] = -1;
            if (this.catCover[c] >= 0) { this.catCover[c] = -1; }   // RemoveCoveredCatFromCrateCache (Magnet lấy bé dưới thùng)
            if (this.G) { this.refreshRaised(false); }              // CountdownGates.RefreshPendingRaisedCells
        } else {
            color = qe.c; cstar = qe.star; ckey = qe.key; hand = qe.hand; sc = qe.sc;
        }
        if (pin) {
            // pinata: không AddConsumed, không tính batch, chỉ CollectedPinataCount++; dây / rào loại pinata (chìa / búa thì có)
            this.pinataGot++;
            // lx / ly = ô của khay đè lên pinata lúc nuốt (như 'eat'): lớp hiển thị cho pinata nhảy vào đúng ngăn đó
            if (this.opts.events) {
                this.ev.push({ t: 'pinata', p: i, cat: c, x: n % this.w, y: Math.floor(n / this.w), lx: n % this.w - this.px[i],
                    ly: Math.floor(n / this.w) - this.py[i] });
            }
            if (ckey >= 0) { this.applyKey(ckey, n, c); }
            if (hand) { this.applyCrateHit(n); }
            return;
        }
        var wasInner = this.innerActive(i);
        // AddConsumed RVA 0x022CF688: lớp trong trước
        if (this.beh[i] === 0) {
            if (wasInner) { this.igot[i]++; } else if (this.got[i] < this.need[i]) { this.got[i]++; }
        }
        var clearedInner = wasInner && !this.innerActive(i);
        this.eaten++;
        if (this.batch > 0) { this.batchCount++; }
        if (clearedInner && !this.rem[i] && this.opts.innerWait) { this.wait[i] = 1; }   // BeginWaitingInnerLayerClearAnim
        var done = this.isComplete(i);
        if (this.opts.events) {
            // lx / ly = ô CỦA KHAY nuốt bé (consumedLocal của OnCatConsumed RVA 0x026E0F0C) tính ngay lúc nuốt: lớp hiển thị cho gà
            // nhảy vào đúng ngăn đang đè lên nó, kể cả khi một khung kéo đi nhiều bước (px đã đổi lúc drain)
            this.ev.push({ t: 'eat', p: i, cat: c, c: color, star: cstar, key: ckey, hand: hand, sc: sc, x: n % this.w,
                y: Math.floor(n / this.w), lx: n % this.w - this.px[i], ly: Math.floor(n / this.w) - this.py[i],
                src: fromBoard ? 0 : 1, d: d, qi: qi, inner: wasInner, last: done });
            if (clearedInner) { this.ev.push({ t: 'innerDone', p: i, c: this.ic[i] }); }
        }
        // tác dụng phụ đúng thứ tự gốc: chìa -> búa -> kéo -> rào
        if (ckey >= 0) { this.applyKey(ckey, n, c); }
        if (hand) { this.applyCrateHit(n); }
        if (sc >= 0) { this.applyRope(sc); }
        if (this.BR) { this.applyBarricade(); }
        if (clearedInner) {
            // ApplyObjectiveProgressForInnerLayerClear RVA 0x022C8984: xong lớp trong cũng tính như một hố xong cho băng / bí ẩn
            this.advanceFrozen(i);
            this.advanceMystery(i);
            this.colorCheck(this.ic[i]);
        }
        if (done) { this.removePiece(i); }
    };
    // ApplyKeyProgressIfNeeded RVA 0x022C7C9C + TryResolveNearestLockedPiece RVA 0x022CD404:
    // hố khoá cùng màu chìa gần ô vừa nuốt nhất (bình phương khoảng cách tới ô gần nhất của hố, hoà: id nhỏ)
    B.applyKey = function (keyColor, n, c) {
        var sx = n % this.w, sy = Math.floor(n / this.w), i, best = -1, bd = 0x7fffffff, dd;
        for (i = 0; i < this.P; i++) {
            if (this.rem[i] || this.lockC[i] !== keyColor || !this.locked(i)) { continue; }
            dd = this.minDist2(i, sx, sy);
            if (best < 0 || dd < bd || (dd === bd && this.pid[i] < this.pid[best])) { best = i; bd = dd; }
        }
        if (best < 0) { return; }
        this.kgot[best]++;
        var unlocked = !this.locked(best);
        if (this.opts.events) { this.ev.push({ t: 'key', p: best, x: sx, y: sy, left: this.keysNeed[best] - this.kgot[best], open: unlocked }); }
        if (unlocked) { this.enqueueAdjacentForPiece(best); }
    };
    // ApplyCrateHitIfNeeded RVA 0x022C81A8 + TryResolveNearestCrate RVA 0x022CD52C: bé có búa -> thùng còn cú gần ô nuốt nhất
    // (bình phương khoảng cách tới ô gần nhất của thùng, hoà: id nhỏ) +1 cú (TryConsumeCrateHit RVA 0x022CF788); đủ thì vỡ
    B.applyCrateHit = function (n) {
        var sx = n % this.w, sy = Math.floor(n / this.w), i, best = -1, bd = 0x7fffffff, dd;
        for (i = this.P0; i < this.P; i++) {
            if (this.rem[i] || this.crateLeft(i) <= 0) { continue; }
            dd = this.minDist2(i, sx, sy);
            if (best < 0 || dd < bd || (dd === bd && this.pid[i] < this.pid[best])) { best = i; bd = dd; }
        }
        if (best < 0) { return; }
        this.chit[best]++;
        var left = this.crateLeft(best);
        if (this.opts.events) { this.ev.push({ t: 'crate', p: best, x: sx, y: sy, left: left }); }
        if (left <= 0) { this.openCrate(best); }
    };
    // thùng vỡ: RevealCoveredPieces RVA 0x022CD640 + RevealCoveredCats RVA 0x022CD828 -> RemovePiece(thùng) RVA 0x022C89D8 (không
    // trừ băng / bí ẩn) -> sự kiện CrateOpened -> EnqueueAdjacentDispenserCollectsForPiece cho từng hố lộ ra. Bé lộ ra đứng nguyên.
    B.openCrate = function (ci) {
        var i, k, shown = [];
        for (i = 0; i < this.P0; i++) { if (this.cover[i] === ci) { this.cover[i] = -1; shown.push(i); } }
        for (k = 0; k < this.C; k++) { if (this.catCover[k] === ci) { this.catCover[k] = -1; } }
        this.removePiece(ci);
        for (k = 0; k < shown.length; k++) { if (!this.rem[shown[k]]) { this.reg(shown[k]); } }   // lưới: hố lộ ra chiếm lại ô
        if (this.opts.events) { this.ev.push({ t: 'crateOpen', p: ci, ps: shown }); }
        for (k = 0; k < shown.length; k++) { this.enqueueAdjacentForPiece(shown[k]); }
    };
    // ApplyRopeProgress RVA 0x022C8558 + RopeModel.TryCut RVA 0x022CE610: dây ĐẦU TIÊN (thứ tự file) còn nấc, cùng màu kéo -> -1, dừng
    B.applyRope = function (sc) {
        var i;
        for (i = 0; i < this.R; i++) {
            if (this.ropeLeft[i] > 0 && this.ropeC[i] === sc) {
                this.ropeLeft[i]--;
                if (this.ropeLeft[i] === 0) { this.refreshBlock(); this.refreshRaised(false); }
                if (this.opts.events) { this.ev.push({ t: 'rope', r: i, left: this.ropeLeft[i] }); }
                return;
            }
        }
    };
    // ApplyBarricadeProgress RVA 0x022C8878 -> MvpBarricadeSystem.ReduceAll RVA 0x022B4B4C: mỗi bé (không pinata) được nuốt
    // (sân / máy nhả / booster) -> MỌI rào còn dài -1 (co về phía ô điều khiển; ô điều khiển chặn mãi)
    B.applyBarricade = function () {
        var i, ch = [];
        for (i = 0; i < this.BR; i++) { if (this.barLeft[i] > 0) { this.barLeft[i]--; ch.push(i, this.barLeft[i]); } }
        if (ch.length) {
            this.refreshBlock();
            if (this.opts.events) { this.ev.push({ t: 'bar', bs: ch }); }
        }
    };
    B.minDist2 = function (i, x, y) {   // PieceModel.GetMinDistanceSquaredToCell RVA 0x022CF820
        var cs = this.cells[i], k, ddx, ddy, m = 0x7fffffff, v;
        for (k = 0; k < cs.length; k++) {
            ddx = this.px[i] + cs[k][0] - x; ddy = this.py[i] + cs[k][1] - y; v = ddx * ddx + ddy * ddy;
            if (v < m) { m = v; }
        }
        return m;
    };
    // AdvanceFrozenPieces RVA 0x022C8BB4: mọi hố băng khác -1 băng; tan hẳn thì thử nhận máy nhả kề
    B.advanceFrozen = function (removed) {
        var i, was;
        for (i = 0; i < this.P; i++) {
            if (i === removed || this.rem[i] || !this.frozen(i)) { continue; }
            was = this.frozen(i);
            this.iprog[i]++;
            if (this.opts.events) { this.ev.push({ t: 'ice', p: i, left: this.iceInit[i] - this.iprog[i], open: was && !this.frozen(i) }); }
            if (was && !this.frozen(i)) { this.enqueueAdjacentForPiece(i); }
        }
    };
    // AdvanceMysteryPieces RVA 0x022C8CE8: mọi hố bí ẩn khác -1; về 0 thì lộ
    B.advanceMystery = function (removed) {
        var i, open;
        for (i = 0; i < this.P; i++) {
            if (i === removed || this.rem[i] || this.myst[i] < 1) { continue; }
            this.myst[i]--;
            open = this.myst[i] === 0;
            if (this.opts.events) { this.ev.push({ t: 'mystery', p: i, left: this.myst[i], open: open }); }
            if (open) { this.enqueueAdjacentForPiece(i); }
        }
    };
    // FinalizeCatCollect nhánh IsComplete: gỡ hố, băng / bí ẩn -1, tách nhóm ghép, kiểm thắng (CheckLevelCompletion RVA 0x022C04F8)
    B.removePiece = function (i) {
        if (this.rem[i]) { return; }
        var gch = this.gatesRemoved(i);   // Gate.NotifyPieceRemoved (TrackRemovedPieceGates)
        this.unreg(i);
        this.rem[i] = 1;
        this.wait[i] = 0;
        if (gch || this.G) { this.refreshRaised(false); }
        if (this.beh[i] !== 2) { this.advanceFrozen(i); this.advanceMystery(i); }
        if (this.opts.events) { this.ev.push({ t: 'done', p: i, c: this.pc[i], area: this.cells[i].length }); }
        if (this.grp[i] >= 0) { this.releaseGroup(this.grp[i]); }
        if (this.beh[i] === 0) { this.colorCheck(this.pc[i]); }
        this.checkWin();
    };
    // CombinedPieceGroupModel.ReleaseRemainingMembers RVA 0x022D0278
    B.releaseGroup = function (g) {
        var m = this.groupMembers[g], k, ids = [];
        for (k = 0; k < m.length; k++) {
            if (this.grp[m[k]] === g) { this.grp[m[k]] = -1; if (!this.rem[m[k]]) { ids.push(m[k]); } }
        }
        if (this.opts.events && ids.length) { this.ev.push({ t: 'unbind', ps: ids }); }
    };
    // ColorCompleteCtrl.HasOutstandingColorStage RVA 0x02719C10: còn hố mục tiêu màu ngoài = c hoặc lớp trong đang là c
    B.colorCheck = function (c) {
        if (c < 0 || (this.colorDoneMask & (1 << c))) { return; }
        var i;
        for (i = 0; i < this.P; i++) {
            if (this.rem[i] || this.beh[i] !== 0) { continue; }
            if (this.pc[i] === c || (this.innerActive(i) && this.ic[i] === c)) { return; }
        }
        this.colorDoneMask |= (1 << c);
        if (this.opts.events) { this.ev.push({ t: 'colorDone', c: c }); }
    };
    B.checkWin = function () {
        if (this.won) { return; }
        var i;
        for (i = 0; i < this.P; i++) { if (!this.rem[i] && this.beh[i] === 0) { return; } }
        this.won = true;
        // CollectPinataOnLevelComplete RVA 0x022CDA10: pinata còn lại trên bàn được gom hết, không tác dụng phụ
        var pin = 0;
        for (i = 0; i < this.C; i++) { if (this.calive[i] && this.cpin[i]) { pin++; } }
        this.pinataGot += pin;
        if (this.opts.events) { this.ev.push({ t: 'win', pinata: pin }); }
    };
    B.isWin = function () { return this.won; };
    B.goalLeft = function () {   // RemainingObjectivePieceCount
        var i, s = 0;
        for (i = 0; i < this.P; i++) { if (!this.rem[i] && this.beh[i] === 0) { s++; } }
        return s;
    };
    // hố lõi xong lớp trong: view báo hoạt cảnh xong (NotifyInnerLayerClearAnimationFinished RVA 0x022C9E88)
    B.endInnerWait = function (i) {
        if (!this.wait[i]) { return; }
        this.wait[i] = 0;
        this.enqueueAdjacentForPiece(i);
        if (this.opts.immediateDispenser) { this.flushPending(); }
    };

    // ======== kéo: các offset bị chặn quanh vị trí hiện tại (FillDragBlockedOffsets RVA 0x022C27B0,
    // CanOccupyDragGroup RVA 0x022C29F0 / CanOccupyDragGroupAlong RVA 0x022C2A70): ô chéo phải qua được CẢ trục x lẫn y
    B.dragBlocked = function (i, out) {
        out.length = 0;
        var R = HBTune.drag.blockRadius, ox, oy, g = this.moveGroup(i, []), k;
        for (k = 0; k < g.length; k++) { this._mv[g[k]] = 1; }
        for (ox = -R; ox <= R; ox++) {
            for (oy = -R; oy <= R; oy++) {
                if (ox === 0 && oy === 0) { continue; }
                if (!this.canOccupyOffset(g, ox, oy)) { out.push(ox, oy); }
            }
        }
        for (k = 0; k < g.length; k++) { this._mv[g[k]] = 0; }
        return out;
    };
    B.canOccupyOffset = function (g, ox, oy) {
        var k, sx = ox > 0 ? 1 : (ox < 0 ? -1 : 0), sy = oy > 0 ? 1 : (oy < 0 ? -1 : 0);
        if (ox !== 0 && oy !== 0) {
            for (k = 0; k < g.length; k++) {
                if (!this.canOccupy(g[k], this.px[g[k]] + ox, this.py[g[k]] + oy, sx, 0, this._mv)) { return false; }
            }
            for (k = 0; k < g.length; k++) {
                if (!this.canOccupy(g[k], this.px[g[k]] + ox, this.py[g[k]] + oy, 0, sy, this._mv)) { return false; }
            }
            return true;
        }
        for (k = 0; k < g.length; k++) {
            if (!this.canOccupy(g[k], this.px[g[k]] + ox, this.py[g[k]] + oy, sx, sy, this._mv)) { return false; }
        }
        return true;
    };
    // trục kéo được của nhóm (MvpInputController.GetDragAllowedAxes RVA 0x022D4F20)
    B.allowedAxes = function (i) {
        var g = this.moveGroup(i, []), k, ax = 1, ay = 1;
        for (k = 0; k < g.length; k++) {
            if (!this.canMove(g[k])) { return [0, 0]; }
            if (this.arrow[g[k]] === 1) { ay = 0; }
            if (this.arrow[g[k]] === 2) { ax = 0; }
        }
        return [ax, ay];
    };
    B.pieceAtCell = function (x, y) { var n = this.cell(x, y); return n < 0 ? -1 : this.pieceAt[n]; };
    B.catAtCell = function (x, y) { var n = this.cell(x, y); return n < 0 ? -1 : this.catAt[n]; };
    B.drain = function () { var e = this.ev; this.ev = []; return e; };

    // ======== snapshot cho solver / hoàn tác (chỉ mảng nhỏ; cells / gates giữ tham chiếu vì Shrinker thay mảng mới)
    var SNAP_I16 = ['px', 'py', 'got', 'igot', 'kgot', 'iprog', 'myst', 'grp', 'dhead', 'catAt', 'pieceAt', 'chit', 'cover',
        'catCover', 'ropeLeft', 'barLeft', 'gateLeft'];
    var SNAP_U8 = ['rem', 'wait', 'shrunk', 'calive', 'spikeUp', 'adBlock', 'opened'];
    B.snapshot = function (s) {
        s = s || {};
        var k, a;
        for (k = 0; k < SNAP_I16.length; k++) {
            a = this[SNAP_I16[k]];
            if (!s[SNAP_I16[k]]) { s[SNAP_I16[k]] = new Int16Array(a.length); }
            s[SNAP_I16[k]].set(a);
        }
        for (k = 0; k < SNAP_U8.length; k++) {
            a = this[SNAP_U8[k]];
            if (!s[SNAP_U8[k]]) { s[SNAP_U8[k]] = new Uint8Array(a.length); }
            s[SNAP_U8[k]].set(a);
        }
        s.cells = this.cells.slice(0); s.gates = this.gates.slice(0); s.arrowA = new Uint8Array(this.arrow);
        s.dtake = [];
        for (k = 0; k < this.D; k++) { s.dtake.push(this.dtake[k] ? this.dtake[k].slice(0) : null); }
        s.pending = this.pending.slice(0);
        s.colorDoneMask = this.colorDoneMask; s.won = this.won; s.eaten = this.eaten; s.steps = this.steps;
        s.pinataGot = this.pinataGot; s.adReward = this.adReward || null; s.adN = this.adN;
        return s;
    };
    B.restore = function (s) {
        var k;
        for (k = 0; k < SNAP_I16.length; k++) { this[SNAP_I16[k]].set(s[SNAP_I16[k]]); }
        for (k = 0; k < SNAP_U8.length; k++) { this[SNAP_U8[k]].set(s[SNAP_U8[k]]); }
        this.cells = s.cells.slice(0); this.gates = s.gates.slice(0); this.arrow.set(s.arrowA);
        for (k = 0; k < this.D; k++) { this.dtake[k] = s.dtake[k] ? s.dtake[k].slice(0) : null; }
        this.pending = s.pending.slice(0);
        this.colorDoneMask = s.colorDoneMask; this.won = s.won; this.eaten = s.eaten; this.steps = s.steps;
        this.pinataGot = s.pinataGot || 0; this.adReward = s.adReward || null;
        var hadAd = this.adN > 0;
        this.adN = s.adN || 0;
        if (this.R || this.BR || this.G || this.adN || hadAd) { this.refreshBlock(); }
        this.ev.length = 0;
    };
    // khoá băm trạng thái (solver): vị trí + tiến độ hố còn sống, bé còn, đầu hàng máy nhả
    B.key = function () {
        var s = '', i, k, v;
        for (i = 0; i < this.P; i++) {
            if (this.rem[i]) { s += '~'; continue; }
            s += String.fromCharCode(48 + this.px[i], 48 + this.py[i], 48 + this.got[i], 48 + this.igot[i], 48 + this.kgot[i],
                48 + this.iprog[i], 48 + this.myst[i], 48 + this.cells[i].length);
        }
        v = 0;
        for (k = 0; k < this.C; k++) {
            if (this.calive[k]) { v |= (1 << (k % 15)); }
            if (k % 15 === 14) { s += String.fromCharCode(48 + v); v = 0; }
        }
        s += String.fromCharCode(48 + v) + '|';
        for (k = 0; k < this.D; k++) { s += String.fromCharCode(48 + this.dhead[k]); }
        // thùng / dây / rào / gai (chỉ khi màn có)
        for (i = this.P0; i < this.P; i++) { s += String.fromCharCode(48 + this.chit[i]); }
        for (k = 0; k < this.R; k++) { s += String.fromCharCode(48 + this.ropeLeft[k]); }
        for (k = 0; k < this.BR; k++) { s += String.fromCharCode(48 + this.barLeft[k]); }
        for (k = 0; k < this.G; k++) {
            s += String.fromCharCode(48 + this.gateLeft[k]);
            if (this.gateLeft[k] < 1) { for (i = 0; i < this.gateCells[k].length; i++) { s += this.spikeUp[this.gateCells[k][i]] ? '^' : '_'; } }
        }
        return s;
    };
    // pinata (meta màn 31, PinataController.ApplyPinataCfg RVA 0x024164EC): các ô trống đặt được 1 bé pinata TRƯỚC khi tạo bàn
    // (ô sân trừ hố / thùng / bé / tường / máy nhả / dây / rào k = 0..count / gai). Meta chọn ngẫu nhiên 1 ô rồi thêm vào lv.cats
    // phần tử [x, y, 0, 0, -1, 0, -1, 1]. Trả [] nếu không còn ô.
    function pinataCells(lv) { return new Board(lv, { events: false }).emptyCells(); }

    return {
        create: function (lv, opts) { return new Board(lv, opts); },
        pinataCells: pinataCells,
        Board: Board
    };
})();
if (typeof module !== 'undefined' && module.exports) { module.exports = HBCore; }
