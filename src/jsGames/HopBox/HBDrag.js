// FILE: src/jsGames/HopBox/HBDrag.js
/**
 * Kéo hố liên tục - viết lại MvpInputController (TryMoveDuringDrag / MoveDragStep / ProcessDragGridSteps /
 * TryCommitDragAxis / EndDrag / RefreshDragSettle) + MvpDragMotion + MvpRoundedDragCollision + MvpDragElasticOffset.
 * Số học thuần, không physics engine (gốc cũng không dùng). Lớp hiển thị CHỈ ĐỌC vị trí: viewX(i) / viewY(i) (đơn vị ô,
 * toạ độ lưới y xuống; cộng 0.5 ra tâm ô).
 *
 *   var dr = HBDrag.create(board);
 *   dr.begin(pi, ptrX, ptrY);   // ngón tay chạm hố pi (toạ độ ô, cùng hệ với lưới)
 *   dr.move(ptrX, ptrY, dt);    // mỗi khung khi ngón còn giữ: chia dt thành bước <= 0.005 s / <= 0.2 ô, chốt ô khi lệch > 0.7501
 *                               // (gốc 0.5001 - xem CẢM GIÁC dưới)
 *   dr.end();                   // thả tay: chốt nốt (làm tròn 0.5001) rồi trôi về ô trong 0,07 s
 *   dr.update(dt);              // mỗi khung: trôi về ô của các hố vừa thả / vừa đầy (isSettling)
 * Mỗi lần chốt ô gọi board.tryStep -> bé bị nuốt NGAY lúc kéo; sự kiện lấy ở board.drain(). Hố đầy giữa lúc kéo thì
 * ngắt kéo (InterruptDragBecausePieceRemoved RVA 0x022D9...).
 */
var HBDrag = (function () {
    var K = HBTune.drag;
    /**
     * CẢM GIÁC (nhánh hopbox-feel 23/11, anh: "kéo tới đâu thu tới đó, nhanh gọn") - số TỰ CHỌN, khác gốc có chủ đích; luật
     * (bước nào đi được, nuốt gì) KHÔNG đổi, bot / solver / bộ sinh gọi tryStep trực tiếp nên không bị ảnh hưởng:
     *  - FOLLOW 200 = 1 / bước tích phân 0,005 s: mỗi bước con khép kín độ lệch -> khay bám ngón 1:1 ngay trong khung (gốc 60:
     *    trễ ~1 khung, ngón 8 ô/s thì khay chậm 0,13 ô). MAXV 150 ô/s (gốc 60) cho vuốt nhanh không bị kẹp.
     *  - Chốt bước LÚC KÉO ở 0,7501 ô (gốc 0,5001): bé bị nuốt khi miệng ngăn còn cách bé <= 0,25 ô -> gà bật đúng lúc khay tới
     *    (gốc nuốt khi khay mới tới nửa ô: gà nhảy ra trước khi khay tới). Lùi lại phải qua -0,75 ô -> trễ 0,5 ô chống rung bước
     *    tới / lui quanh mép nửa ô. THẢ TAY vẫn làm tròn ở 0,5001 (ô gần nhất) như gốc.
     *  - Thả tay: trôi về ô trong SNAP_T 0,07 s (ease-out bậc 3, gốc lerp 35 ~ 0,18 s mới yên). Khay đầy giữa lúc kéo (đã gỡ
     *    khỏi lõi) cũng trôi nốt vào ô của nó -> gà cuối nhảy vào đúng chỗ, khay đầy không đứng khựng giữa đường.
     */
    var FOLLOW = 1 / K.stepDt, MAXV = 150, COMMIT_DRAG = 0.7501, SNAP_T = 0.07;

    // MvpRoundedDragCollision.GetHit RVA 0x022DA82C: điểm (start, so với tâm ô chặn) đi delta, va hình vuông bo góc
    // (cạnh +-0.98 khi trục kia <= 0.48; góc = tròn bán kính 0.5 tâm (+-0.48, +-0.48))
    function getHit(sx, sy, ddx, ddy, hit) {
        var sign, f, o, nx, ny, a, b, c, disc, t, len;
        for (sign = -1; sign <= 1; sign += 2) {
            // RefreshSideHit RVA 0x022DA908 (ngang rồi dọc)
            if (ddx * sign < 0) {
                f = (sign * K.outer - sx) / ddx;
                if (f >= 0 && f <= hit.f) {
                    o = sy + ddy * f;
                    if (Math.abs(o) <= K.core) { hit.has = true; hit.f = f; hit.nx = sign; hit.ny = 0; }
                }
            }
            if (ddy * sign < 0) {
                f = (sign * K.outer - sy) / ddy;
                if (f >= 0 && f <= hit.f) {
                    o = sx + ddx * f;
                    if (Math.abs(o) <= K.core) { hit.has = true; hit.f = f; hit.nx = 0; hit.ny = sign; }
                }
            }
            // RefreshCornerHit RVA 0x022DA9A0 (góc y -1 rồi +1)
            cornerHit(sx, sy, ddx, ddy, sign, -1, hit);
            cornerHit(sx, sy, ddx, ddy, sign, 1, hit);
        }
        return hit;
    }
    function cornerHit(sx, sy, ddx, ddy, gx, gy, hit) {
        var a = ddx * ddx + ddy * ddy, px, py, b, disc, t, len, nx, ny;
        if (!(a > 0)) { return; }
        px = sx - gx * K.core; py = sy - gy * K.core;
        b = ddx * px + ddy * py;
        disc = b * b - a * (px * px + py * py - K.cornerR * K.cornerR);
        if (disc < 0) { return; }
        t = (-b - Math.sqrt(disc)) / a;
        if (t < 0 || t > hit.f) { return; }
        px += ddx * t; py += ddy * t;
        len = Math.sqrt(px * px + py * py);
        if (len <= 1e-05) { nx = 0; ny = 0; } else { nx = px / len; ny = py / len; }
        if (gx * nx >= 0 && gy * ny >= 0 && ddx * nx + ddy * ny < 0) { hit.f = t; hit.nx = nx; hit.ny = ny; hit.has = true; }
    }

    function Drag(board) {
        this.b = board;
        var P = board.P;
        this.vx = new Float64Array(P); this.vy = new Float64Array(P);   // vị trí hiển thị (ô)
        this.settle = new Uint8Array(P);
        this.sox = new Float64Array(P); this.soy = new Float64Array(P); this.stt = new Float64Array(P);   // trôi về ô: lệch đầu, giờ
        this.commitAt = COMMIT_DRAG;
        this.active = -1;
        this.dragging = false;
        this.follow = [];
        this.mx = 0; this.my = 0;           // MvpDragMotion.Position (ô)
        this.offX = 0; this.offY = 0;       // _dragPointerToPieceOffsetWorld
        this.resX = 0; this.resY = 0;       // _residualOffsetWorld (ô)
        this.elX = 0; this.elY = 0;         // MvpDragElasticOffset.Offset
        this.axX = 1; this.axY = 1;
        this.normals = [];                  // _contactNormals (phẳng: nx, ny, ...)
        this.obs = [];                      // tâm ô chặn tuyệt đối (phẳng)
        this._blk = [];
        this._hit = { has: false, f: 1, nx: 0, ny: 0 };
        this.stepsCommitted = 0;
        this.syncAll();
    }
    var D = Drag.prototype;

    D.syncAll = function () {
        var i;
        for (i = 0; i < this.b.P; i++) { this.vx[i] = this.b.px[i]; this.vy[i] = this.b.py[i]; this.settle[i] = 0; }
    };
    D.snap = function (i) { this.vx[i] = this.b.px[i]; this.vy[i] = this.b.py[i]; this.settle[i] = 0; };
    D.viewX = function (i) { return this.vx[i]; };
    D.viewY = function (i) { return this.vy[i]; };
    D.isDragging = function () { return this.dragging; };

    // TryBeginDrag RVA 0x022D863C: chỉ hố CanMove; vị trí chuyển động khởi từ vị trí HIỂN THỊ hiện tại (có thể đang trôi)
    D.begin = function (i, ptrX, ptrY) {
        var b = this.b;
        if (this.dragging || i < 0 || b.rem[i] || !b.canMove(i)) { return false; }
        this.active = i;
        this.follow = b.moveGroup(i, []);
        var k;
        for (k = 0; k < this.follow.length; k++) { this.settle[this.follow[k]] = 0; }   // StopDragSettle
        this.offX = ptrX - this.vx[i]; this.offY = ptrY - this.vy[i];
        this.resX = 0; this.resY = 0; this.elX = 0; this.elY = 0;
        this.mx = this.vx[i]; this.my = this.vy[i];
        this.normals.length = 0;
        this.dragging = true;
        this.stepsCommitted = 0;
        this.refreshResidual();
        return true;
    };

    D.refreshAxes = function () {   // GetDragAllowedAxes RVA 0x022D4F20
        var a = this.b.allowedAxes(this.active);
        this.axX = a[0]; this.axY = a[1];
    };
    D.refreshResidual = function () {   // RefreshMotionResidual RVA 0x022D40D8
        var i = this.active;
        this.resX = this.mx - this.b.px[i]; this.resY = this.my - this.b.py[i];
    };

    // TryMoveDuringDrag RVA 0x022D5898
    D.move = function (ptrX, ptrY, dt) {
        if (!this.dragging) { return; }
        var tx = ptrX - this.offX, ty = ptrY - this.offY, rem = dt, n = 0, st;
        while (rem > 0 && this.dragging) {
            st = this.stepTime(tx, ty, rem);
            this.moveStep(tx, ty, st);
            if (n++ >= K.maxSteps - 1) { break; }
            rem -= st;
        }
        this.refreshView();
    };
    // GetMotionStepTime RVA 0x022D5C40
    D.stepTime = function (tx, ty, rem) {
        this.refreshAxes();
        var vx = clamp(this.axX * (tx - this.mx) * FOLLOW), vy = clamp(this.axY * (ty - this.my) * FOLLOW);
        var sp = Math.sqrt(vx * vx + vy * vy), t = Math.min(rem, K.stepDt);
        if (sp > 0 && K.stepDist / sp <= t) { t = K.stepDist / sp; }
        return t;
    };
    function clamp(v) { return v > MAXV ? MAXV : (v < -MAXV ? -MAXV : v); }

    // MoveDragStep RVA 0x022D5D2C
    D.moveStep = function (tx, ty, dt) {
        var b = this.b, i = this.active, k;
        this.refreshAxes();
        var ax = this.axX, ay = this.axY;
        // RefreshDragObstacles RVA 0x022D6034: offset bị chặn quanh ô hiện tại -> tâm tuyệt đối
        b.dragBlocked(i, this._blk);
        this.obs.length = 0;
        for (k = 0; k < this._blk.length; k += 2) { this.obs.push(b.px[i] + this._blk[k], b.py[i] + this._blk[k + 1]); }
        var vx = clamp(ax * (tx - this.mx) * FOLLOW), vy = clamp(ay * (ty - this.my) * FOLLOW);
        this.motionMove(vx, vy, dt, ax, ay);
        // GetBlockedDisplacement RVA 0x022D63E8 -> MvpDragElasticOffset.Refresh RVA 0x022D64FC
        var bd = this.blockedDisp(this.mx + ax * (tx - this.mx), this.my + ay * (ty - this.my));
        this.elasticRefresh(ax * bd[0], ay * bd[1], dt);
        this.refreshResidual();
        this.processGridSteps();
    };

    // MvpDragMotion.Move RVA 0x022D61B4: tối đa 4 lần chạm-trượt, lùi skin, bỏ thành phần đâm vào pháp tuyến
    D.motionMove = function (vx, vy, dt, ax, ay) {
        var ddx = vx * dt, ddy = vy * dt, it = 4, len2, hit, f, dot, k, o;
        this.normals.length = 0;
        while (true) {
            len2 = ddx * ddx + ddy * ddy;
            if (len2 <= 1e-08) { return; }
            hit = this._hit; hit.has = false; hit.f = 1; hit.nx = 0; hit.ny = 0;
            for (k = 0; k < this.obs.length; k += 2) { getHit(this.mx - this.obs[k], this.my - this.obs[k + 1], ddx, ddy, hit); }
            if (!hit.has) { this.mx += ddx; this.my += ddy; return; }
            f = hit.f - K.skin / Math.sqrt(len2);
            if (f <= 0) { f = 0; }
            this.mx += ddx * f; this.my += ddy * f;
            this.normals.push(hit.nx, hit.ny);
            o = 1 - hit.f;
            ddx *= o; ddy *= o;
            dot = ddx * hit.nx + ddy * hit.ny;
            if (dot > 0) { dot = 0; }
            it--;
            ddx = ax * (ddx - dot * hit.nx); ddy = ay * (ddy - dot * hit.ny);
            if (it === 0) { return; }
        }
    };
    D.blockedDisp = function (tx, ty) {
        var rx = tx - this.mx, ry = ty - this.my, bx = 0, by = 0, k, nx, ny, dot;
        for (k = 0; k < this.normals.length; k += 2) {
            nx = this.normals[k]; ny = this.normals[k + 1];
            dot = rx * nx + ry * ny;
            if (dot > 0) { dot = 0; }
            bx += nx * dot; by += ny * dot; rx -= nx * dot; ry -= ny * dot;
        }
        return [bx, by];
    };
    // MvpDragElasticOffset.Refresh: đích = dấu(d) x 0.1 x ln(1 + 1.2 x min(1, |d| x 0.25)) / ln(2.2); làm mượt 1 - e^(-35 dt)
    D.elasticRefresh = function (bx, by, dt) {
        var s = 1 - Math.exp(-K.elasticFollow * dt);
        if (s < 0) { s = 0; }
        this.elX += (axisOff(bx) - this.elX) * s;
        this.elY += (axisOff(by) - this.elY) * s;
    };
    function axisOff(d) {
        var f = Math.abs(d) / K.elasticDist;
        if (f > 1) { f = 1; }
        return (d >= 0 ? K.elasticMax : -K.elasticMax) * (Math.log(f * K.elasticCurve + 1) / Math.log(1 + K.elasticCurve));
    }

    // ProcessDragGridSteps RVA 0x022D6754: trục lệch nhiều hơn trước, rồi trục kia, trục kia được mà trục đầu hỏng thì thử lại
    D.processGridSteps = function () {
        var rx = Math.abs(this.resX), ry = Math.abs(this.resY), a, c;
        a = this.commitAxis(ry <= rx);
        if (!this.dragging) { return; }
        this.refreshResidual();
        c = this.commitAxis(rx < ry);
        if (!this.dragging) { return; }
        this.refreshResidual();
        if (c && !a) { this.commitAxis(ry <= rx); }
        if (!this.dragging) { return; }
        this.refreshResidual();
    };
    // TryCommitDragAxis RVA 0x022D6814: lệch >= ngưỡng theo trục -> TryMovePieceOneStep một ô (kéo: COMMIT_DRAG, thả: 0.5001 gốc)
    D.commitAxis = function (horiz) {
        var v = horiz ? this.resX : this.resY;
        if (Math.abs(v) < this.commitAt) { return false; }
        var s = v > 0 ? 1 : -1, b = this.b, i = this.active;
        var ok = horiz ? b.tryStep(i, s, 0) : b.tryStep(i, 0, s);
        if (!ok) { return false; }
        this.stepsCommitted++;
        if (b.rem[i]) { this.interrupt(); }
        return true;
    };
    // InterruptDragBecausePieceRemoved: hố đầy biến mất giữa lúc kéo -> ngắt kéo, các hố còn lại trong nhóm trôi về ô
    // (cảm giác: cả hố VỪA ĐẦY cũng trôi nốt vào ô của nó - gà cuối nhảy vào đúng chỗ, lớp hiển thị cho bay đi sau đó)
    D.interrupt = function () {
        var k, j;
        this.dragging = false;
        for (k = 0; k < this.follow.length; k++) {
            j = this.follow[k];
            this.startSettle(j);
        }
        this.active = -1;
        this.follow = [];
        this.resX = this.resY = this.elX = this.elY = 0;
    };

    // vị trí hiển thị các hố đang theo tay: ô dữ liệu + phần dư + dãn (MoveDragStep cuối hàm)
    D.refreshView = function () {
        if (!this.dragging) { return; }
        var k, j, b = this.b;
        for (k = 0; k < this.follow.length; k++) {
            j = this.follow[k];
            if (b.rem[j]) { continue; }
            this.vx[j] = b.px[j] + this.resX + this.elX;
            this.vy[j] = b.py[j] + this.resY + this.elY;
        }
    };

    // EndDrag RVA 0x022D8244: chốt nốt phần dư rồi StartDragSettle
    D.end = function () {
        if (!this.dragging) { return; }
        this.refreshResidual();
        this.commitAt = K.commit;            // thả tay: làm tròn về ô gần nhất như gốc (0.5001)
        this.processGridSteps();
        this.commitAt = COMMIT_DRAG;
        if (!this.dragging) { return; }
        this.refreshView();
        var k;
        for (k = 0; k < this.follow.length; k++) { this.startSettle(this.follow[k]); }
        this.dragging = false;
        this.active = -1;
        this.follow = [];
        this.resX = this.resY = this.elX = this.elY = 0;
        this.normals.length = 0;
    };
    D.startSettle = function (j) {
        this.settle[j] = 1;
        this.sox[j] = this.vx[j] - this.b.px[j]; this.soy[j] = this.vy[j] - this.b.py[j];
        this.stt[j] = 0;
    };
    /** Hố j đang trôi về ô (sau thả tay / vừa đầy)? */
    D.isSettling = function (j) { return !!this.settle[j]; };

    // Thả tay (gốc RefreshDragSettle RVA 0x022D7B10: lerp 35): trôi về ô trong SNAP_T giây, ease-out bậc 3, tới nơi gán đúng ô.
    // Hố đã gỡ (đầy) vẫn trôi nếu đang trôi; không trôi thì giữ nguyên chỗ hiển thị cuối.
    D.update = function (dt) {
        var i, u, e, b = this.b;
        for (i = 0; i < b.P; i++) {
            if (!this.settle[i]) {
                if (b.rem[i]) { continue; }
                if (!(this.dragging && this.follow.indexOf(i) >= 0)) { this.vx[i] = b.px[i]; this.vy[i] = b.py[i]; }
                continue;
            }
            this.stt[i] += Math.max(dt, K.settleMinDt);
            u = this.stt[i] / SNAP_T;
            if (u >= 1) { this.vx[i] = b.px[i]; this.vy[i] = b.py[i]; this.settle[i] = 0; continue; }
            e = 1 - u; e = e * e * e;
            this.vx[i] = b.px[i] + this.sox[i] * e;
            this.vy[i] = b.py[i] + this.soy[i] * e;
        }
    };

    return {
        create: function (board) { return new Drag(board); },
        getHit: function (sx, sy, ddx, ddy) { return getHit(sx, sy, ddx, ddy, { has: false, f: 1, nx: 0, ny: 0 }); },
        axisOffset: axisOff
    };
})();
if (typeof module !== 'undefined' && module.exports) { module.exports = HBDrag; }
