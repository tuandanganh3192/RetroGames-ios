// FILE: src/jsGames/SandHaul/SHCanvas.js
/**
 * "Vải vẽ" điểm ảnh cho JSB: MỘT texture RGBA8888 (nạp từ PNG trong suốt res/SandHaul/canvas/*.png) được ghi đè bằng
 * gl.texSubImage2D từ một Uint8Array mỗi khung có thay đổi, hiển thị bằng một cc.Sprite thường. Dùng cho lưới cát W x H
 * của màn (đọc từ gói màn: 256 x 128 = 32 768 hạt với tranh 2:1, 1 texel = 1 hạt) và dòng hạt bay. Bộ đệm đúng W x H, ghi
 * vào góc trên-trái của texture (PNG lớn hơn hoặc bằng: sand_canvas.png 256 x 256), sprite cắt rect (0, 0, W, H).
 * KHÔNG dùng DrawNode vẽ lại mỗi khung (rác native -> sập, xem bẫy JSB).
 *
 * Vì sao cách này (docs/GAMES/SandHaul.md mục "Vẽ cát"):
 *   - JSB 3.17 không có cc.Texture2D.initWithData / updateWithData; cc.Image.initWithRawData có binding nhưng tham số
 *     unsigned char* "NO CONVERSION" (jsb_cocos2dx_auto.cpp) -> luôn lỗi. Có gl._texSubImage2D nhận ArrayBufferView
 *     (jsb_opengl_functions.cpp JSB_glTexSubImage2D, JSB_get_arraybufferview_dataptr) + cc.GLNode (js_bindings_opengl.cpp).
 *   - Thứ tự vẽ trong node: [mồi] sprite 1 texel cùng texture (đen, blend ONE/ONE = vô hình) -> renderer gắn texture QUA bộ
 *     đệm trạng thái GL của cocos (GL::bindTexture2DN, unit 0) và flush lô trước CustomCommand; [GLNode] gl.bindTexture thô
 *     (trùng cái đã gắn -> bộ đệm vẫn đúng) + gl.texSubImage2D các hàng bẩn; [sprite] vẽ texture vừa cập nhật (cùng khung).
 *     Cách "mồi" lấy từ MHTrail.js (Monster Catch) — gọi gl.bindTexture thô mà không mồi là lệch bộ đệm, sprite sau vẽ sai.
 *   - Mất context GL (Android quay lại app): cocos nạp lại PNG trống -> event_renderer_recreated -> tải lại cả texture.
 * Không có cc / gl (harness node): vẫn giữ bộ đệm để soát, chỉ bỏ bước tải lên.
 *
 *   var cv = SHCanvas.create(parent, z, 'res/SandHaul/canvas/sand_canvas.png', 256, 192);
 *   cv.u32[i] = màu ABGR; cv.markRows(y0, y1);   // GLNode tự tải lên ở lượt vẽ kế tiếp
 *   cv.sprite (cc.Sprite) để đặt vị trí / tỉ lệ;  cv.destroy()
 */
var SHCanvas = (function () {
    var LE = (function () { var b = new Uint8Array([1, 0, 0, 0]); return new Uint32Array(b.buffer)[0] === 1; })();

    function canGL() {
        return typeof cc !== 'undefined' && !!cc.GLNode && typeof gl !== 'undefined' && !!gl.texSubImage2D && !!gl.bindTexture;
    }

    /** Màu (r, g, b, a 0..255) -> số 32 bit đúng thứ tự byte RGBA trong bộ nhớ. */
    function rgba(r, g, b, a) {
        return LE ? (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0
                  : (((r & 255) << 24) | ((g & 255) << 16) | ((b & 255) << 8) | (a & 255)) >>> 0;
    }

    var _all = [];
    if (canGL() && cc.eventManager && !cc._shCanvasCtx) {
        cc._shCanvasCtx = true;
        cc.eventManager.addCustomListener('event_renderer_recreated', function () {
            for (var i = 0; i < _all.length; i++) _all[i].markRows(0, _all[i].th - 1);
        });
    }

    function Canvas(parent, z, file, tw, th) {
        this.tw = tw;
        this.th = th;
        this.u8 = new Uint8Array(tw * th * 4);
        this.u32 = new Uint32Array(this.u8.buffer);
        this.y0 = 0;
        this.y1 = th - 1;
        this.uploads = 0;
        this.gl = canGL();
        this.node = new cc.Node();
        parent.addChild(this.node, z);
        var tex = cc.textureCache.addImage(file);
        this.tex = tex;
        if (tex && tex.setAliasTexParameters) tex.setAliasTexParameters();     // NEAREST: hạt sắc cạnh
        var self = this;
        if (this.gl && tex) {
            var bait = new cc.Sprite(tex, cc.rect(0, 0, 1, 1));
            bait.setColor(cc.color(0, 0, 0));
            bait.setBlendFunc(cc.ONE, cc.ONE);
            this.node.addChild(bait, 0);
            this.bait = bait;
            var gn = new cc.GLNode();
            gn.draw = function () { self._upload(); };
            this.node.addChild(gn, 1);
        }
        var ts = tex && tex.getContentSize ? tex.getContentSize() : { width: tw, height: th };
        if (ts.width < tw || ts.height < th) cc.log('SHCanvas: texture ' + file + ' nho hon ' + tw + 'x' + th);
        this.sprite = (ts.width === tw && ts.height === th) ? new cc.Sprite(tex) : new cc.Sprite(tex, cc.rect(0, 0, tw, th));
        this.sprite.setAnchorPoint(0, 0);
        this.node.addChild(this.sprite, 2);
        _all.push(this);
    }

    Canvas.prototype.markRows = function (a, b) {
        if (a < 0) a = 0;
        if (b > this.th - 1) b = this.th - 1;
        if (a > b) return;
        if (this.y1 < this.y0) { this.y0 = a; this.y1 = b; return; }
        if (a < this.y0) this.y0 = a;
        if (b > this.y1) this.y1 = b;
    };

    /** Đặt vải lên vùng (x, y) góc DƯỚI-trái, rộng w cao h (toạ độ node cha cocos). Mồi nằm dưới sprite, trong khung. */
    Canvas.prototype.place = function (x, y, w, h) {
        this.node.setPosition(x, y);
        this.sprite.setScale(w / this.tw, h / this.th);
        if (this.bait) this.bait.setPosition(1, 1);
    };

    Canvas.prototype._upload = function () {
        if (this.y1 < this.y0 || !this.tex) return;
        var a = this.y0, b = this.y1, w = this.tw;
        gl.bindTexture(gl.TEXTURE_2D, this.tex.getName());
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, a, w, b - a + 1, gl.RGBA, gl.UNSIGNED_BYTE,
            a === 0 && b === this.th - 1 ? this.u8 : this.u8.subarray(a * w * 4, (b + 1) * w * 4));
        this.y0 = this.th;
        this.y1 = -1;
        this.uploads++;
    };

    /** Harness / không GL: coi như đã tải. */
    Canvas.prototype.flushNoGL = function () { if (!this.gl) { this.y0 = this.th; this.y1 = -1; } };

    Canvas.prototype.destroy = function () {
        var k = _all.indexOf(this);
        if (k >= 0) _all.splice(k, 1);
        if (cc.sys && cc.sys.isObjectValid && !cc.sys.isObjectValid(this.node)) return;   // cha đã gỡ cả cây: node bị JSB nhả rồi
        if (this.node.getParent()) this.node.removeFromParent(true);
    };

    return { create: function (parent, z, file, tw, th) { return new Canvas(parent, z, file, tw, th); }, rgba: rgba, LE: LE, canGL: canGL };
})();
