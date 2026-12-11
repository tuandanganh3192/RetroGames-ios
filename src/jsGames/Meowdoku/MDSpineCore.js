// FILE: src/jsGames/Meowdoku/MDSpineCore.js — SINH BỞI tools/md_spine.py, KHÔNG SỬA TAY.
// spine-core 4.2 (Spine Runtimes, Esoteric Software, Spine Runtimes License Agreement:
// https://esotericsoftware.com/spine-runtimes-license) dịch xuống ES5; toàn cục `spine` đổi tên MDSpineCore.
var MDSpineCore = (function () {
"use strict";
var __extends = (this && this.__extends) || (function () {
    var extendStatics = function (d, b) {
        extendStatics = Object.setPrototypeOf ||
            ({ __proto__: [] } instanceof Array && function (d, b) { d.__proto__ = b; }) ||
            function (d, b) { for (var p in b) if (Object.prototype.hasOwnProperty.call(b, p)) d[p] = b[p]; };
        return extendStatics(d, b);
    };
    return function (d, b) {
        if (typeof b !== "function" && b !== null)
            throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
        extendStatics(d, b);
        function __() { this.constructor = d; }
        d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
})();
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
var __values = (this && this.__values) || function(o) {
    var s = typeof Symbol === "function" && Symbol.iterator, m = s && o[s], i = 0;
    if (m) return m.call(o);
    if (o && typeof o.length === "number") return {
        next: function () {
            if (o && i >= o.length) o = void 0;
            return { value: o && o[i++], done: !o };
        }
    };
    throw new TypeError(s ? "Object is not iterable." : "Symbol.iterator is not defined.");
};
var spine = (function () {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p;
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __export = function (target, all) {
        for (var name in all)
            __defProp(target, name, { get: all[name], enumerable: true });
    };
    var __copyProps = function (to, from, except, desc) {
        var e_1, _q;
        if (from && typeof from === "object" || typeof from === "function") {
            var _loop_1 = function (key) {
                if (!__hasOwnProp.call(to, key) && key !== except)
                    __defProp(to, key, { get: function () { return from[key]; }, enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
            };
            try {
                for (var _r = __values(__getOwnPropNames(from)), _s = _r.next(); !_s.done; _s = _r.next()) {
                    var key = _s.value;
                    _loop_1(key);
                }
            }
            catch (e_1_1) { e_1 = { error: e_1_1 }; }
            finally {
                try {
                    if (_s && !_s.done && (_q = _r.return)) _q.call(_r);
                }
                finally { if (e_1) throw e_1.error; }
            }
        }
        return to;
    };
    var __toCommonJS = function (mod) { return __copyProps(__defProp({}, "__esModule", { value: true }), mod); };
    var index_exports = {};
    __export(index_exports, {
        AlphaTimeline: function () { return AlphaTimeline; },
        Animation: function () { return Animation; },
        AnimationState: function () { return AnimationState; },
        AnimationStateAdapter: function () { return AnimationStateAdapter; },
        AnimationStateData: function () { return AnimationStateData; },
        AssetCache: function () { return AssetCache; },
        AssetManagerBase: function () { return AssetManagerBase; },
        AtlasAttachmentLoader: function () { return AtlasAttachmentLoader; },
        Attachment: function () { return Attachment; },
        AttachmentTimeline: function () { return AttachmentTimeline; },
        BinaryInput: function () { return BinaryInput; },
        BlendMode: function () { return BlendMode; },
        Bone: function () { return Bone; },
        BoneData: function () { return BoneData; },
        BoundingBoxAttachment: function () { return BoundingBoxAttachment; },
        CURRENT: function () { return CURRENT; },
        ClippingAttachment: function () { return ClippingAttachment; },
        Color: function () { return Color; },
        ConstraintData: function () { return ConstraintData; },
        CurveTimeline: function () { return CurveTimeline; },
        CurveTimeline1: function () { return CurveTimeline1; },
        CurveTimeline2: function () { return CurveTimeline2; },
        DebugUtils: function () { return DebugUtils; },
        DeformTimeline: function () { return DeformTimeline; },
        Downloader: function () { return Downloader; },
        DrawOrderTimeline: function () { return DrawOrderTimeline; },
        Event: function () { return Event; },
        EventData: function () { return EventData; },
        EventQueue: function () { return EventQueue; },
        EventTimeline: function () { return EventTimeline; },
        EventType: function () { return EventType; },
        FIRST: function () { return FIRST; },
        FakeTexture: function () { return FakeTexture; },
        HOLD_FIRST: function () { return HOLD_FIRST; },
        HOLD_MIX: function () { return HOLD_MIX; },
        HOLD_SUBSEQUENT: function () { return HOLD_SUBSEQUENT; },
        IkConstraint: function () { return IkConstraint; },
        IkConstraintData: function () { return IkConstraintData; },
        IkConstraintTimeline: function () { return IkConstraintTimeline; },
        Inherit: function () { return Inherit; },
        InheritTimeline: function () { return InheritTimeline; },
        IntSet: function () { return IntSet; },
        Interpolation: function () { return Interpolation; },
        MathUtils: function () { return MathUtils; },
        MeshAttachment: function () { return MeshAttachment; },
        MixBlend: function () { return MixBlend; },
        MixDirection: function () { return MixDirection; },
        PathAttachment: function () { return PathAttachment; },
        PathConstraint: function () { return PathConstraint; },
        PathConstraintData: function () { return PathConstraintData; },
        PathConstraintMixTimeline: function () { return PathConstraintMixTimeline; },
        PathConstraintPositionTimeline: function () { return PathConstraintPositionTimeline; },
        PathConstraintSpacingTimeline: function () { return PathConstraintSpacingTimeline; },
        Physics: function () { return Physics; },
        PhysicsConstraintDampingTimeline: function () { return PhysicsConstraintDampingTimeline; },
        PhysicsConstraintGravityTimeline: function () { return PhysicsConstraintGravityTimeline; },
        PhysicsConstraintInertiaTimeline: function () { return PhysicsConstraintInertiaTimeline; },
        PhysicsConstraintMassTimeline: function () { return PhysicsConstraintMassTimeline; },
        PhysicsConstraintMixTimeline: function () { return PhysicsConstraintMixTimeline; },
        PhysicsConstraintResetTimeline: function () { return PhysicsConstraintResetTimeline; },
        PhysicsConstraintStrengthTimeline: function () { return PhysicsConstraintStrengthTimeline; },
        PhysicsConstraintTimeline: function () { return PhysicsConstraintTimeline; },
        PhysicsConstraintWindTimeline: function () { return PhysicsConstraintWindTimeline; },
        PointAttachment: function () { return PointAttachment; },
        Pool: function () { return Pool; },
        PositionMode: function () { return PositionMode; },
        Pow: function () { return Pow; },
        PowOut: function () { return PowOut; },
        RGB2Timeline: function () { return RGB2Timeline; },
        RGBA2Timeline: function () { return RGBA2Timeline; },
        RGBATimeline: function () { return RGBATimeline; },
        RGBTimeline: function () { return RGBTimeline; },
        RegionAttachment: function () { return RegionAttachment; },
        RotateMode: function () { return RotateMode; },
        RotateTimeline: function () { return RotateTimeline; },
        SETUP: function () { return SETUP; },
        SUBSEQUENT: function () { return SUBSEQUENT; },
        ScaleTimeline: function () { return ScaleTimeline; },
        ScaleXTimeline: function () { return ScaleXTimeline; },
        ScaleYTimeline: function () { return ScaleYTimeline; },
        SequenceTimeline: function () { return SequenceTimeline; },
        ShearTimeline: function () { return ShearTimeline; },
        ShearXTimeline: function () { return ShearXTimeline; },
        ShearYTimeline: function () { return ShearYTimeline; },
        Skeleton: function () { return Skeleton; },
        SkeletonBinary: function () { return SkeletonBinary; },
        SkeletonBounds: function () { return SkeletonBounds; },
        SkeletonClipping: function () { return SkeletonClipping; },
        SkeletonData: function () { return SkeletonData; },
        SkeletonJson: function () { return SkeletonJson; },
        Skin: function () { return Skin; },
        SkinEntry: function () { return SkinEntry; },
        Slot: function () { return Slot; },
        SlotData: function () { return SlotData; },
        SpacingMode: function () { return SpacingMode; },
        StringSet: function () { return StringSet; },
        Texture: function () { return Texture; },
        TextureAtlas: function () { return TextureAtlas; },
        TextureAtlasPage: function () { return TextureAtlasPage; },
        TextureAtlasRegion: function () { return TextureAtlasRegion; },
        TextureFilter: function () { return TextureFilter; },
        TextureRegion: function () { return TextureRegion; },
        TextureWrap: function () { return TextureWrap; },
        TimeKeeper: function () { return TimeKeeper; },
        Timeline: function () { return Timeline; },
        TrackEntry: function () { return TrackEntry; },
        TransformConstraint: function () { return TransformConstraint; },
        TransformConstraintData: function () { return TransformConstraintData; },
        TransformConstraintTimeline: function () { return TransformConstraintTimeline; },
        TranslateTimeline: function () { return TranslateTimeline; },
        TranslateXTimeline: function () { return TranslateXTimeline; },
        TranslateYTimeline: function () { return TranslateYTimeline; },
        Triangulator: function () { return Triangulator; },
        Utils: function () { return Utils; },
        Vector2: function () { return Vector2; },
        VertexAttachment: function () { return VertexAttachment; },
        WindowedMean: function () { return WindowedMean; }
    });
    var IntSet = (function () {
        function class_1() {
            this.array = new Array();
        }
        class_1.prototype.add = function (value) {
            var contains = this.contains(value);
            this.array[value | 0] = value | 0;
            return !contains;
        };
        class_1.prototype.contains = function (value) {
            return this.array[value | 0] != void 0;
        };
        class_1.prototype.remove = function (value) {
            this.array[value | 0] = void 0;
        };
        class_1.prototype.clear = function () {
            this.array.length = 0;
        };
        return class_1;
    }());
    var StringSet = (function () {
        function class_2() {
            this.entries = {};
            this.size = 0;
        }
        class_2.prototype.add = function (value) {
            var contains = this.entries[value];
            this.entries[value] = true;
            if (!contains) {
                this.size++;
                return true;
            }
            return false;
        };
        class_2.prototype.addAll = function (values) {
            var oldSize = this.size;
            for (var i = 0, n = values.length; i < n; i++)
                this.add(values[i]);
            return oldSize != this.size;
        };
        class_2.prototype.contains = function (value) {
            return this.entries[value];
        };
        class_2.prototype.clear = function () {
            this.entries = {};
            this.size = 0;
        };
        return class_2;
    }());
    var Color = (_a = (function () {
            function _Color(r, g, b, a) {
                if (r === void 0) { r = 0; }
                if (g === void 0) { g = 0; }
                if (b === void 0) { b = 0; }
                if (a === void 0) { a = 0; }
                this.r = r;
                this.g = g;
                this.b = b;
                this.a = a;
            }
            _Color.prototype.set = function (r, g, b, a) {
                this.r = r;
                this.g = g;
                this.b = b;
                this.a = a;
                return this.clamp();
            };
            _Color.prototype.setFromColor = function (c) {
                this.r = c.r;
                this.g = c.g;
                this.b = c.b;
                this.a = c.a;
                return this;
            };
            _Color.prototype.setFromString = function (hex) {
                hex = hex.charAt(0) == "#" ? hex.substr(1) : hex;
                this.r = parseInt(hex.substr(0, 2), 16) / 255;
                this.g = parseInt(hex.substr(2, 2), 16) / 255;
                this.b = parseInt(hex.substr(4, 2), 16) / 255;
                this.a = hex.length != 8 ? 1 : parseInt(hex.substr(6, 2), 16) / 255;
                return this;
            };
            _Color.prototype.add = function (r, g, b, a) {
                this.r += r;
                this.g += g;
                this.b += b;
                this.a += a;
                return this.clamp();
            };
            _Color.prototype.clamp = function () {
                if (this.r < 0)
                    this.r = 0;
                else if (this.r > 1)
                    this.r = 1;
                if (this.g < 0)
                    this.g = 0;
                else if (this.g > 1)
                    this.g = 1;
                if (this.b < 0)
                    this.b = 0;
                else if (this.b > 1)
                    this.b = 1;
                if (this.a < 0)
                    this.a = 0;
                else if (this.a > 1)
                    this.a = 1;
                return this;
            };
            _Color.rgba8888ToColor = function (color, value) {
                color.r = ((value & 4278190080) >>> 24) / 255;
                color.g = ((value & 16711680) >>> 16) / 255;
                color.b = ((value & 65280) >>> 8) / 255;
                color.a = (value & 255) / 255;
            };
            _Color.rgb888ToColor = function (color, value) {
                color.r = ((value & 16711680) >>> 16) / 255;
                color.g = ((value & 65280) >>> 8) / 255;
                color.b = (value & 255) / 255;
            };
            _Color.prototype.toRgb888 = function () {
                var hex = function (x) { return ("0" + (x * 255).toString(16)).slice(-2); };
                return Number("0x" + hex(this.r) + hex(this.g) + hex(this.b));
            };
            _Color.fromString = function (hex, color) {
                if (color === void 0) { color = new _a(); }
                return color.setFromString(hex);
            };
            return _Color;
        }()),
        _a.WHITE = new _a(1, 1, 1, 1),
        _a.RED = new _a(1, 0, 0, 1),
        _a.GREEN = new _a(0, 1, 0, 1),
        _a.BLUE = new _a(0, 0, 1, 1),
        _a.MAGENTA = new _a(1, 0, 1, 1),
        _a);
    var MathUtils = (_b = (function () {
            function _MathUtils() {
            }
            _MathUtils.clamp = function (value, min, max) {
                if (value < min)
                    return min;
                if (value > max)
                    return max;
                return value;
            };
            _MathUtils.cosDeg = function (degrees) {
                return Math.cos(degrees * _b.degRad);
            };
            _MathUtils.sinDeg = function (degrees) {
                return Math.sin(degrees * _b.degRad);
            };
            _MathUtils.atan2Deg = function (y, x) {
                return Math.atan2(y, x) * _b.degRad;
            };
            _MathUtils.signum = function (value) {
                return value > 0 ? 1 : value < 0 ? -1 : 0;
            };
            _MathUtils.toInt = function (x) {
                return x > 0 ? Math.floor(x) : Math.ceil(x);
            };
            _MathUtils.cbrt = function (x) {
                var y = Math.pow(Math.abs(x), 1 / 3);
                return x < 0 ? -y : y;
            };
            _MathUtils.randomTriangular = function (min, max) {
                return _b.randomTriangularWith(min, max, (min + max) * 0.5);
            };
            _MathUtils.randomTriangularWith = function (min, max, mode) {
                var u = Math.random();
                var d = max - min;
                if (u <= (mode - min) / d)
                    return min + Math.sqrt(u * d * (mode - min));
                return max - Math.sqrt((1 - u) * d * (max - mode));
            };
            _MathUtils.isPowerOfTwo = function (value) {
                return value && (value & value - 1) === 0;
            };
            return _MathUtils;
        }()),
        _b.PI = 3.1415927,
        _b.PI2 = _b.PI * 2,
        _b.invPI2 = 1 / _b.PI2,
        _b.radiansToDegrees = 180 / _b.PI,
        _b.radDeg = _b.radiansToDegrees,
        _b.degreesToRadians = _b.PI / 180,
        _b.degRad = _b.degreesToRadians,
        _b);
    var Interpolation = (function () {
        function Interpolation() {
        }
        Interpolation.prototype.apply = function (start, end, a) {
            return start + (end - start) * this.applyInternal(a);
        };
        return Interpolation;
    }());
    var Pow = (function (_super) {
        __extends(class_3, _super);
        function class_3(power) {
            var _this = _super.call(this) || this;
            _this.power = 2;
            _this.power = power;
            return _this;
        }
        class_3.prototype.applyInternal = function (a) {
            if (a <= 0.5)
                return Math.pow(a * 2, this.power) / 2;
            return Math.pow((a - 1) * 2, this.power) / (this.power % 2 == 0 ? -2 : 2) + 1;
        };
        return class_3;
    }(Interpolation));
    var PowOut = (function (_super) {
        __extends(PowOut, _super);
        function PowOut(power) {
            return _super.call(this, power) || this;
        }
        PowOut.prototype.applyInternal = function (a) {
            return Math.pow(a - 1, this.power) * (this.power % 2 == 0 ? -1 : 1) + 1;
        };
        return PowOut;
    }(Pow));
    var Utils = (_c = (function () {
            function _Utils() {
            }
            _Utils.arrayCopy = function (source, sourceStart, dest, destStart, numElements) {
                for (var i = sourceStart, j = destStart; i < sourceStart + numElements; i++, j++) {
                    dest[j] = source[i];
                }
            };
            _Utils.arrayFill = function (array, fromIndex, toIndex, value) {
                for (var i = fromIndex; i < toIndex; i++)
                    array[i] = value;
            };
            _Utils.setArraySize = function (array, size, value) {
                if (value === void 0) { value = 0; }
                var oldSize = array.length;
                if (oldSize == size)
                    return array;
                array.length = size;
                if (oldSize < size) {
                    for (var i = oldSize; i < size; i++)
                        array[i] = value;
                }
                return array;
            };
            _Utils.ensureArrayCapacity = function (array, size, value) {
                if (value === void 0) { value = 0; }
                if (array.length >= size)
                    return array;
                return _c.setArraySize(array, size, value);
            };
            _Utils.newArray = function (size, defaultValue) {
                var array = new Array(size);
                for (var i = 0; i < size; i++)
                    array[i] = defaultValue;
                return array;
            };
            _Utils.newFloatArray = function (size) {
                if (_c.SUPPORTS_TYPED_ARRAYS)
                    return new Float32Array(size);
                else {
                    var array = new Array(size);
                    for (var i = 0; i < array.length; i++)
                        array[i] = 0;
                    return array;
                }
            };
            _Utils.newShortArray = function (size) {
                if (_c.SUPPORTS_TYPED_ARRAYS)
                    return new Int16Array(size);
                else {
                    var array = new Array(size);
                    for (var i = 0; i < array.length; i++)
                        array[i] = 0;
                    return array;
                }
            };
            _Utils.toFloatArray = function (array) {
                return _c.SUPPORTS_TYPED_ARRAYS ? new Float32Array(array) : array;
            };
            _Utils.toSinglePrecision = function (value) {
                return _c.SUPPORTS_TYPED_ARRAYS ? Math.fround(value) : value;
            };
            _Utils.webkit602BugfixHelper = function (alpha, blend) {
            };
            _Utils.contains = function (array, element, identity) {
                if (identity === void 0) { identity = true; }
                for (var i = 0; i < array.length; i++)
                    if (array[i] == element)
                        return true;
                return false;
            };
            _Utils.enumValue = function (type, name) {
                return type[name[0].toUpperCase() + name.slice(1)];
            };
            return _Utils;
        }()),
        _c.SUPPORTS_TYPED_ARRAYS = typeof Float32Array !== "undefined",
        _c);
    var DebugUtils = (function () {
        function DebugUtils() {
        }
        DebugUtils.logBones = function (skeleton) {
            for (var i = 0; i < skeleton.bones.length; i++) {
                var bone = skeleton.bones[i];
                console.log(bone.data.name + ", " + bone.a + ", " + bone.b + ", " + bone.c + ", " + bone.d + ", " + bone.worldX + ", " + bone.worldY);
            }
        };
        return DebugUtils;
    }());
    var Pool = (function () {
        function class_4(instantiator) {
            this.items = new Array();
            this.instantiator = instantiator;
        }
        class_4.prototype.obtain = function () {
            return this.items.length > 0 ? this.items.pop() : this.instantiator();
        };
        class_4.prototype.free = function (item) {
            if (item.reset)
                item.reset();
            this.items.push(item);
        };
        class_4.prototype.freeAll = function (items) {
            for (var i = 0; i < items.length; i++)
                this.free(items[i]);
        };
        class_4.prototype.clear = function () {
            this.items.length = 0;
        };
        return class_4;
    }());
    var Vector2 = (function () {
        function Vector2(x, y) {
            if (x === void 0) { x = 0; }
            if (y === void 0) { y = 0; }
            this.x = x;
            this.y = y;
        }
        Vector2.prototype.set = function (x, y) {
            this.x = x;
            this.y = y;
            return this;
        };
        Vector2.prototype.length = function () {
            var x = this.x;
            var y = this.y;
            return Math.sqrt(x * x + y * y);
        };
        Vector2.prototype.normalize = function () {
            var len = this.length();
            if (len != 0) {
                this.x /= len;
                this.y /= len;
            }
            return this;
        };
        return Vector2;
    }());
    var TimeKeeper = (function () {
        function class_5() {
            this.maxDelta = 0.064;
            this.framesPerSecond = 0;
            this.delta = 0;
            this.totalTime = 0;
            this.lastTime = Date.now() / 1e3;
            this.frameCount = 0;
            this.frameTime = 0;
        }
        class_5.prototype.update = function () {
            var now = Date.now() / 1e3;
            this.delta = now - this.lastTime;
            this.frameTime += this.delta;
            this.totalTime += this.delta;
            if (this.delta > this.maxDelta)
                this.delta = this.maxDelta;
            this.lastTime = now;
            this.frameCount++;
            if (this.frameTime > 1) {
                this.framesPerSecond = this.frameCount / this.frameTime;
                this.frameTime = 0;
                this.frameCount = 0;
            }
        };
        return class_5;
    }());
    var WindowedMean = (function () {
        function class_6(windowSize) {
            if (windowSize === void 0) { windowSize = 32; }
            this.addedValues = 0;
            this.lastValue = 0;
            this.mean = 0;
            this.dirty = true;
            this.values = new Array(windowSize);
        }
        class_6.prototype.hasEnoughData = function () {
            return this.addedValues >= this.values.length;
        };
        class_6.prototype.addValue = function (value) {
            if (this.addedValues < this.values.length)
                this.addedValues++;
            this.values[this.lastValue++] = value;
            if (this.lastValue > this.values.length - 1)
                this.lastValue = 0;
            this.dirty = true;
        };
        class_6.prototype.getMean = function () {
            if (this.hasEnoughData()) {
                if (this.dirty) {
                    var mean = 0;
                    for (var i = 0; i < this.values.length; i++)
                        mean += this.values[i];
                    this.mean = mean / this.values.length;
                    this.dirty = false;
                }
                return this.mean;
            }
            return 0;
        };
        return class_6;
    }());
    var Attachment = (function () {
        function class_7(name) {
            if (!name)
                throw new Error("name cannot be null.");
            this.name = name;
        }
        return class_7;
    }());
    var VertexAttachment = (_d = (function (_super) {
            __extends(_VertexAttachment, _super);
            function _VertexAttachment(name) {
                var _this = _super.call(this, name) || this;
                _this.id = _d.nextID++;
                _this.bones = null;
                _this.vertices = [];
                _this.worldVerticesLength = 0;
                _this.timelineAttachment = _this;
                return _this;
            }
            _VertexAttachment.prototype.computeWorldVertices = function (slot, start, count, worldVertices, offset, stride) {
                count = offset + (count >> 1) * stride;
                var skeleton = slot.bone.skeleton;
                var deformArray = slot.deform;
                var vertices = this.vertices;
                var bones = this.bones;
                if (!bones) {
                    if (deformArray.length > 0)
                        vertices = deformArray;
                    var bone = slot.bone;
                    var x = bone.worldX;
                    var y = bone.worldY;
                    var a = bone.a, b = bone.b, c = bone.c, d = bone.d;
                    for (var v2 = start, w = offset; w < count; v2 += 2, w += stride) {
                        var vx = vertices[v2], vy = vertices[v2 + 1];
                        worldVertices[w] = vx * a + vy * b + x;
                        worldVertices[w + 1] = vx * c + vy * d + y;
                    }
                    return;
                }
                var v = 0, skip = 0;
                for (var i = 0; i < start; i += 2) {
                    var n = bones[v];
                    v += n + 1;
                    skip += n;
                }
                var skeletonBones = skeleton.bones;
                if (deformArray.length == 0) {
                    for (var w = offset, b = skip * 3; w < count; w += stride) {
                        var wx = 0, wy = 0;
                        var n = bones[v++];
                        n += v;
                        for (; v < n; v++, b += 3) {
                            var bone = skeletonBones[bones[v]];
                            var vx = vertices[b], vy = vertices[b + 1], weight = vertices[b + 2];
                            wx += (vx * bone.a + vy * bone.b + bone.worldX) * weight;
                            wy += (vx * bone.c + vy * bone.d + bone.worldY) * weight;
                        }
                        worldVertices[w] = wx;
                        worldVertices[w + 1] = wy;
                    }
                }
                else {
                    var deform = deformArray;
                    for (var w = offset, b = skip * 3, f = skip << 1; w < count; w += stride) {
                        var wx = 0, wy = 0;
                        var n = bones[v++];
                        n += v;
                        for (; v < n; v++, b += 3, f += 2) {
                            var bone = skeletonBones[bones[v]];
                            var vx = vertices[b] + deform[f], vy = vertices[b + 1] + deform[f + 1], weight = vertices[b + 2];
                            wx += (vx * bone.a + vy * bone.b + bone.worldX) * weight;
                            wy += (vx * bone.c + vy * bone.d + bone.worldY) * weight;
                        }
                        worldVertices[w] = wx;
                        worldVertices[w + 1] = wy;
                    }
                }
            };
            _VertexAttachment.prototype.copyTo = function (attachment) {
                if (this.bones) {
                    attachment.bones = new Array(this.bones.length);
                    Utils.arrayCopy(this.bones, 0, attachment.bones, 0, this.bones.length);
                }
                else
                    attachment.bones = null;
                if (this.vertices) {
                    attachment.vertices = Utils.newFloatArray(this.vertices.length);
                    Utils.arrayCopy(this.vertices, 0, attachment.vertices, 0, this.vertices.length);
                }
                attachment.worldVerticesLength = this.worldVerticesLength;
                attachment.timelineAttachment = this.timelineAttachment;
            };
            return _VertexAttachment;
        }(Attachment)),
        _d.nextID = 0,
        _d);
    var Sequence = (_e = (function () {
            function _Sequence(count) {
                this.id = _e.nextID();
                this.start = 0;
                this.digits = 0;
                this.setupIndex = 0;
                this.regions = new Array(count);
            }
            _Sequence.prototype.copy = function () {
                var copy = new _e(this.regions.length);
                Utils.arrayCopy(this.regions, 0, copy.regions, 0, this.regions.length);
                copy.start = this.start;
                copy.digits = this.digits;
                copy.setupIndex = this.setupIndex;
                return copy;
            };
            _Sequence.prototype.apply = function (slot, attachment) {
                var index = slot.sequenceIndex;
                if (index == -1)
                    index = this.setupIndex;
                if (index >= this.regions.length)
                    index = this.regions.length - 1;
                var region = this.regions[index];
                if (attachment.region != region) {
                    attachment.region = region;
                    attachment.updateRegion();
                }
            };
            _Sequence.prototype.getPath = function (basePath, index) {
                var result = basePath;
                var frame = (this.start + index).toString();
                for (var i = this.digits - frame.length; i > 0; i--)
                    result += "0";
                result += frame;
                return result;
            };
            _Sequence.nextID = function () {
                return _e._nextID++;
            };
            return _Sequence;
        }()),
        _e._nextID = 0,
        _e);
    var SequenceMode = (function (SequenceMode2) {
        SequenceMode2[SequenceMode2["hold"] = 0] = "hold";
        SequenceMode2[SequenceMode2["once"] = 1] = "once";
        SequenceMode2[SequenceMode2["loop"] = 2] = "loop";
        SequenceMode2[SequenceMode2["pingpong"] = 3] = "pingpong";
        SequenceMode2[SequenceMode2["onceReverse"] = 4] = "onceReverse";
        SequenceMode2[SequenceMode2["loopReverse"] = 5] = "loopReverse";
        SequenceMode2[SequenceMode2["pingpongReverse"] = 6] = "pingpongReverse";
        return SequenceMode2;
    })(SequenceMode || {});
    var SequenceModeValues = [
        0,
        1,
        2,
        3,
        4,
        5,
        6
    ];
    var Animation = (function () {
        function class_8(name, timelines, duration) {
            this.timelines = [];
            this.timelineIds = new StringSet();
            if (!name)
                throw new Error("name cannot be null.");
            this.name = name;
            this.setTimelines(timelines);
            this.duration = duration;
        }
        class_8.prototype.setTimelines = function (timelines) {
            if (!timelines)
                throw new Error("timelines cannot be null.");
            this.timelines = timelines;
            this.timelineIds.clear();
            for (var i = 0; i < timelines.length; i++)
                this.timelineIds.addAll(timelines[i].getPropertyIds());
        };
        class_8.prototype.hasTimeline = function (ids) {
            for (var i = 0; i < ids.length; i++)
                if (this.timelineIds.contains(ids[i]))
                    return true;
            return false;
        };
        class_8.prototype.apply = function (skeleton, lastTime, time, loop, events, alpha, blend, direction) {
            if (!skeleton)
                throw new Error("skeleton cannot be null.");
            if (loop && this.duration != 0) {
                time %= this.duration;
                if (lastTime > 0)
                    lastTime %= this.duration;
            }
            var timelines = this.timelines;
            for (var i = 0, n = timelines.length; i < n; i++)
                timelines[i].apply(skeleton, lastTime, time, events, alpha, blend, direction);
        };
        return class_8;
    }());
    var MixBlend = (function (MixBlend2) {
        MixBlend2[MixBlend2["setup"] = 0] = "setup";
        MixBlend2[MixBlend2["first"] = 1] = "first";
        MixBlend2[MixBlend2["replace"] = 2] = "replace";
        MixBlend2[MixBlend2["add"] = 3] = "add";
        return MixBlend2;
    })(MixBlend || {});
    var MixDirection = (function (MixDirection2) {
        MixDirection2[MixDirection2["mixIn"] = 0] = "mixIn";
        MixDirection2[MixDirection2["mixOut"] = 1] = "mixOut";
        return MixDirection2;
    })(MixDirection || {});
    var Property = {
        rotate: 0,
        x: 1,
        y: 2,
        scaleX: 3,
        scaleY: 4,
        shearX: 5,
        shearY: 6,
        inherit: 7,
        rgb: 8,
        alpha: 9,
        rgb2: 10,
        attachment: 11,
        deform: 12,
        event: 13,
        drawOrder: 14,
        ikConstraint: 15,
        transformConstraint: 16,
        pathConstraintPosition: 17,
        pathConstraintSpacing: 18,
        pathConstraintMix: 19,
        physicsConstraintInertia: 20,
        physicsConstraintStrength: 21,
        physicsConstraintDamping: 22,
        physicsConstraintMass: 23,
        physicsConstraintWind: 24,
        physicsConstraintGravity: 25,
        physicsConstraintMix: 26,
        physicsConstraintReset: 27,
        sequence: 28
    };
    var Timeline = (function () {
        function class_9(frameCount, propertyIds) {
            this.propertyIds = propertyIds;
            this.frames = Utils.newFloatArray(frameCount * this.getFrameEntries());
        }
        class_9.prototype.getPropertyIds = function () {
            return this.propertyIds;
        };
        class_9.prototype.getFrameEntries = function () {
            return 1;
        };
        class_9.prototype.getFrameCount = function () {
            return this.frames.length / this.getFrameEntries();
        };
        class_9.prototype.getDuration = function () {
            return this.frames[this.frames.length - this.getFrameEntries()];
        };
        class_9.search1 = function (frames, time) {
            var n = frames.length;
            for (var i = 1; i < n; i++)
                if (frames[i] > time)
                    return i - 1;
            return n - 1;
        };
        class_9.search = function (frames, time, step) {
            var n = frames.length;
            for (var i = step; i < n; i += step)
                if (frames[i] > time)
                    return i - step;
            return n - step;
        };
        return class_9;
    }());
    var CurveTimeline = (function (_super) {
        __extends(class_10, _super);
        function class_10(frameCount, bezierCount, propertyIds) {
            var _this = _super.call(this, frameCount, propertyIds) || this;
            _this.curves = Utils.newFloatArray(frameCount + bezierCount * 18);
            _this.curves[frameCount - 1] = 1;
            return _this;
        }
        class_10.prototype.setLinear = function (frame) {
            this.curves[frame] = 0;
        };
        class_10.prototype.setStepped = function (frame) {
            this.curves[frame] = 1;
        };
        class_10.prototype.shrink = function (bezierCount) {
            var size = this.getFrameCount() + bezierCount * 18;
            if (this.curves.length > size) {
                var newCurves = Utils.newFloatArray(size);
                Utils.arrayCopy(this.curves, 0, newCurves, 0, size);
                this.curves = newCurves;
            }
        };
        class_10.prototype.setBezier = function (bezier, frame, value, time1, value1, cx1, cy1, cx2, cy2, time2, value2) {
            var curves = this.curves;
            var i = this.getFrameCount() + bezier * 18;
            if (value == 0)
                curves[frame] = 2 + i;
            var tmpx = (time1 - cx1 * 2 + cx2) * 0.03, tmpy = (value1 - cy1 * 2 + cy2) * 0.03;
            var dddx = ((cx1 - cx2) * 3 - time1 + time2) * 6e-3, dddy = ((cy1 - cy2) * 3 - value1 + value2) * 6e-3;
            var ddx = tmpx * 2 + dddx, ddy = tmpy * 2 + dddy;
            var dx = (cx1 - time1) * 0.3 + tmpx + dddx * 0.16666667, dy = (cy1 - value1) * 0.3 + tmpy + dddy * 0.16666667;
            var x = time1 + dx, y = value1 + dy;
            for (var n = i + 18; i < n; i += 2) {
                curves[i] = x;
                curves[i + 1] = y;
                dx += ddx;
                dy += ddy;
                ddx += dddx;
                ddy += dddy;
                x += dx;
                y += dy;
            }
        };
        class_10.prototype.getBezierValue = function (time, frameIndex, valueOffset, i) {
            var curves = this.curves;
            if (curves[i] > time) {
                var x2 = this.frames[frameIndex], y2 = this.frames[frameIndex + valueOffset];
                return y2 + (time - x2) / (curves[i] - x2) * (curves[i + 1] - y2);
            }
            var n = i + 18;
            for (i += 2; i < n; i += 2) {
                if (curves[i] >= time) {
                    var x2 = curves[i - 2], y2 = curves[i - 1];
                    return y2 + (time - x2) / (curves[i] - x2) * (curves[i + 1] - y2);
                }
            }
            frameIndex += this.getFrameEntries();
            var x = curves[n - 2], y = curves[n - 1];
            return y + (time - x) / (this.frames[frameIndex] - x) * (this.frames[frameIndex + valueOffset] - y);
        };
        return class_10;
    }(Timeline));
    var CurveTimeline1 = (function (_super) {
        __extends(CurveTimeline1, _super);
        function CurveTimeline1(frameCount, bezierCount, propertyId) {
            return _super.call(this, frameCount, bezierCount, [propertyId]) || this;
        }
        CurveTimeline1.prototype.getFrameEntries = function () {
            return 2;
        };
        CurveTimeline1.prototype.setFrame = function (frame, time, value) {
            frame <<= 1;
            this.frames[frame] = time;
            this.frames[frame + 1] = value;
        };
        CurveTimeline1.prototype.getCurveValue = function (time) {
            var frames = this.frames;
            var i = frames.length - 2;
            for (var ii = 2; ii <= i; ii += 2) {
                if (frames[ii] > time) {
                    i = ii - 2;
                    break;
                }
            }
            var curveType = this.curves[i >> 1];
            switch (curveType) {
                case 0:
                    var before = frames[i], value = frames[i + 1];
                    return value + (time - before) / (frames[i + 2] - before) * (frames[i + 2 + 1] - value);
                case 1:
                    return frames[i + 1];
            }
            return this.getBezierValue(time, i, 1, curveType - 2);
        };
        CurveTimeline1.prototype.getRelativeValue = function (time, alpha, blend, current, setup) {
            if (time < this.frames[0]) {
                switch (blend) {
                    case 0:
                        return setup;
                    case 1:
                        return current + (setup - current) * alpha;
                }
                return current;
            }
            var value = this.getCurveValue(time);
            switch (blend) {
                case 0:
                    return setup + value * alpha;
                case 1:
                case 2:
                    value += setup - current;
            }
            return current + value * alpha;
        };
        CurveTimeline1.prototype.getAbsoluteValue = function (time, alpha, blend, current, setup) {
            if (time < this.frames[0]) {
                switch (blend) {
                    case 0:
                        return setup;
                    case 1:
                        return current + (setup - current) * alpha;
                }
                return current;
            }
            var value = this.getCurveValue(time);
            if (blend == 0)
                return setup + (value - setup) * alpha;
            return current + (value - current) * alpha;
        };
        CurveTimeline1.prototype.getAbsoluteValue2 = function (time, alpha, blend, current, setup, value) {
            if (time < this.frames[0]) {
                switch (blend) {
                    case 0:
                        return setup;
                    case 1:
                        return current + (setup - current) * alpha;
                }
                return current;
            }
            if (blend == 0)
                return setup + (value - setup) * alpha;
            return current + (value - current) * alpha;
        };
        CurveTimeline1.prototype.getScaleValue = function (time, alpha, blend, direction, current, setup) {
            var frames = this.frames;
            if (time < frames[0]) {
                switch (blend) {
                    case 0:
                        return setup;
                    case 1:
                        return current + (setup - current) * alpha;
                }
                return current;
            }
            var value = this.getCurveValue(time) * setup;
            if (alpha == 1) {
                if (blend == 3)
                    return current + value - setup;
                return value;
            }
            if (direction == 1) {
                switch (blend) {
                    case 0:
                        return setup + (Math.abs(value) * MathUtils.signum(setup) - setup) * alpha;
                    case 1:
                    case 2:
                        return current + (Math.abs(value) * MathUtils.signum(current) - current) * alpha;
                }
            }
            else {
                var s = 0;
                switch (blend) {
                    case 0:
                        s = Math.abs(setup) * MathUtils.signum(value);
                        return s + (value - s) * alpha;
                    case 1:
                    case 2:
                        s = Math.abs(current) * MathUtils.signum(value);
                        return s + (value - s) * alpha;
                }
            }
            return current + (value - setup) * alpha;
        };
        return CurveTimeline1;
    }(CurveTimeline));
    var CurveTimeline2 = (function (_super) {
        __extends(CurveTimeline2, _super);
        function CurveTimeline2(frameCount, bezierCount, propertyId1, propertyId2) {
            return _super.call(this, frameCount, bezierCount, [propertyId1, propertyId2]) || this;
        }
        CurveTimeline2.prototype.getFrameEntries = function () {
            return 3;
        };
        CurveTimeline2.prototype.setFrame = function (frame, time, value1, value2) {
            frame *= 3;
            this.frames[frame] = time;
            this.frames[frame + 1] = value1;
            this.frames[frame + 2] = value2;
        };
        return CurveTimeline2;
    }(CurveTimeline));
    var RotateTimeline = (function (_super) {
        __extends(class_11, _super);
        function class_11(frameCount, bezierCount, boneIndex) {
            var _this = _super.call(this, frameCount, bezierCount, Property.rotate + "|" + boneIndex) || this;
            _this.boneIndex = 0;
            _this.boneIndex = boneIndex;
            return _this;
        }
        class_11.prototype.apply = function (skeleton, lastTime, time, events, alpha, blend, direction) {
            var bone = skeleton.bones[this.boneIndex];
            if (bone.active)
                bone.rotation = this.getRelativeValue(time, alpha, blend, bone.rotation, bone.data.rotation);
        };
        return class_11;
    }(CurveTimeline1));
    var TranslateTimeline = (function (_super) {
        __extends(class_12, _super);
        function class_12(frameCount, bezierCount, boneIndex) {
            var _this = _super.call(this, frameCount, bezierCount, Property.x + "|" + boneIndex, Property.y + "|" + boneIndex) || this;
            _this.boneIndex = 0;
            _this.boneIndex = boneIndex;
            return _this;
        }
        class_12.prototype.apply = function (skeleton, lastTime, time, events, alpha, blend, direction) {
            var bone = skeleton.bones[this.boneIndex];
            if (!bone.active)
                return;
            var frames = this.frames;
            if (time < frames[0]) {
                switch (blend) {
                    case 0:
                        bone.x = bone.data.x;
                        bone.y = bone.data.y;
                        return;
                    case 1:
                        bone.x += (bone.data.x - bone.x) * alpha;
                        bone.y += (bone.data.y - bone.y) * alpha;
                }
                return;
            }
            var x = 0, y = 0;
            var i = Timeline.search(frames, time, 3);
            var curveType = this.curves[i / 3];
            switch (curveType) {
                case 0:
                    var before = frames[i];
                    x = frames[i + 1];
                    y = frames[i + 2];
                    var t = (time - before) / (frames[i + 3] - before);
                    x += (frames[i + 3 + 1] - x) * t;
                    y += (frames[i + 3 + 2] - y) * t;
                    break;
                case 1:
                    x = frames[i + 1];
                    y = frames[i + 2];
                    break;
                default:
                    x = this.getBezierValue(time, i, 1, curveType - 2);
                    y = this.getBezierValue(time, i, 2, curveType + 18 - 2);
            }
            switch (blend) {
                case 0:
                    bone.x = bone.data.x + x * alpha;
                    bone.y = bone.data.y + y * alpha;
                    break;
                case 1:
                case 2:
                    bone.x += (bone.data.x + x - bone.x) * alpha;
                    bone.y += (bone.data.y + y - bone.y) * alpha;
                    break;
                case 3:
                    bone.x += x * alpha;
                    bone.y += y * alpha;
            }
        };
        return class_12;
    }(CurveTimeline2));
    var TranslateXTimeline = (function (_super) {
        __extends(class_13, _super);
        function class_13(frameCount, bezierCount, boneIndex) {
            var _this = _super.call(this, frameCount, bezierCount, Property.x + "|" + boneIndex) || this;
            _this.boneIndex = 0;
            _this.boneIndex = boneIndex;
            return _this;
        }
        class_13.prototype.apply = function (skeleton, lastTime, time, events, alpha, blend, direction) {
            var bone = skeleton.bones[this.boneIndex];
            if (bone.active)
                bone.x = this.getRelativeValue(time, alpha, blend, bone.x, bone.data.x);
        };
        return class_13;
    }(CurveTimeline1));
    var TranslateYTimeline = (function (_super) {
        __extends(class_14, _super);
        function class_14(frameCount, bezierCount, boneIndex) {
            var _this = _super.call(this, frameCount, bezierCount, Property.y + "|" + boneIndex) || this;
            _this.boneIndex = 0;
            _this.boneIndex = boneIndex;
            return _this;
        }
        class_14.prototype.apply = function (skeleton, lastTime, time, events, alpha, blend, direction) {
            var bone = skeleton.bones[this.boneIndex];
            if (bone.active)
                bone.y = this.getRelativeValue(time, alpha, blend, bone.y, bone.data.y);
        };
        return class_14;
    }(CurveTimeline1));
    var ScaleTimeline = (function (_super) {
        __extends(class_15, _super);
        function class_15(frameCount, bezierCount, boneIndex) {
            var _this = _super.call(this, frameCount, bezierCount, Property.scaleX + "|" + boneIndex, Property.scaleY + "|" + boneIndex) || this;
            _this.boneIndex = 0;
            _this.boneIndex = boneIndex;
            return _this;
        }
        class_15.prototype.apply = function (skeleton, lastTime, time, events, alpha, blend, direction) {
            var bone = skeleton.bones[this.boneIndex];
            if (!bone.active)
                return;
            var frames = this.frames;
            if (time < frames[0]) {
                switch (blend) {
                    case 0:
                        bone.scaleX = bone.data.scaleX;
                        bone.scaleY = bone.data.scaleY;
                        return;
                    case 1:
                        bone.scaleX += (bone.data.scaleX - bone.scaleX) * alpha;
                        bone.scaleY += (bone.data.scaleY - bone.scaleY) * alpha;
                }
                return;
            }
            var x, y;
            var i = Timeline.search(frames, time, 3);
            var curveType = this.curves[i / 3];
            switch (curveType) {
                case 0:
                    var before = frames[i];
                    x = frames[i + 1];
                    y = frames[i + 2];
                    var t = (time - before) / (frames[i + 3] - before);
                    x += (frames[i + 3 + 1] - x) * t;
                    y += (frames[i + 3 + 2] - y) * t;
                    break;
                case 1:
                    x = frames[i + 1];
                    y = frames[i + 2];
                    break;
                default:
                    x = this.getBezierValue(time, i, 1, curveType - 2);
                    y = this.getBezierValue(time, i, 2, curveType + 18 - 2);
            }
            x *= bone.data.scaleX;
            y *= bone.data.scaleY;
            if (alpha == 1) {
                if (blend == 3) {
                    bone.scaleX += x - bone.data.scaleX;
                    bone.scaleY += y - bone.data.scaleY;
                }
                else {
                    bone.scaleX = x;
                    bone.scaleY = y;
                }
            }
            else {
                var bx = 0, by = 0;
                if (direction == 1) {
                    switch (blend) {
                        case 0:
                            bx = bone.data.scaleX;
                            by = bone.data.scaleY;
                            bone.scaleX = bx + (Math.abs(x) * MathUtils.signum(bx) - bx) * alpha;
                            bone.scaleY = by + (Math.abs(y) * MathUtils.signum(by) - by) * alpha;
                            break;
                        case 1:
                        case 2:
                            bx = bone.scaleX;
                            by = bone.scaleY;
                            bone.scaleX = bx + (Math.abs(x) * MathUtils.signum(bx) - bx) * alpha;
                            bone.scaleY = by + (Math.abs(y) * MathUtils.signum(by) - by) * alpha;
                            break;
                        case 3:
                            bone.scaleX += (x - bone.data.scaleX) * alpha;
                            bone.scaleY += (y - bone.data.scaleY) * alpha;
                    }
                }
                else {
                    switch (blend) {
                        case 0:
                            bx = Math.abs(bone.data.scaleX) * MathUtils.signum(x);
                            by = Math.abs(bone.data.scaleY) * MathUtils.signum(y);
                            bone.scaleX = bx + (x - bx) * alpha;
                            bone.scaleY = by + (y - by) * alpha;
                            break;
                        case 1:
                        case 2:
                            bx = Math.abs(bone.scaleX) * MathUtils.signum(x);
                            by = Math.abs(bone.scaleY) * MathUtils.signum(y);
                            bone.scaleX = bx + (x - bx) * alpha;
                            bone.scaleY = by + (y - by) * alpha;
                            break;
                        case 3:
                            bone.scaleX += (x - bone.data.scaleX) * alpha;
                            bone.scaleY += (y - bone.data.scaleY) * alpha;
                    }
                }
            }
        };
        return class_15;
    }(CurveTimeline2));
    var ScaleXTimeline = (function (_super) {
        __extends(class_16, _super);
        function class_16(frameCount, bezierCount, boneIndex) {
            var _this = _super.call(this, frameCount, bezierCount, Property.scaleX + "|" + boneIndex) || this;
            _this.boneIndex = 0;
            _this.boneIndex = boneIndex;
            return _this;
        }
        class_16.prototype.apply = function (skeleton, lastTime, time, events, alpha, blend, direction) {
            var bone = skeleton.bones[this.boneIndex];
            if (bone.active)
                bone.scaleX = this.getScaleValue(time, alpha, blend, direction, bone.scaleX, bone.data.scaleX);
        };
        return class_16;
    }(CurveTimeline1));
    var ScaleYTimeline = (function (_super) {
        __extends(class_17, _super);
        function class_17(frameCount, bezierCount, boneIndex) {
            var _this = _super.call(this, frameCount, bezierCount, Property.scaleY + "|" + boneIndex) || this;
            _this.boneIndex = 0;
            _this.boneIndex = boneIndex;
            return _this;
        }
        class_17.prototype.apply = function (skeleton, lastTime, time, events, alpha, blend, direction) {
            var bone = skeleton.bones[this.boneIndex];
            if (bone.active)
                bone.scaleY = this.getScaleValue(time, alpha, blend, direction, bone.scaleY, bone.data.scaleY);
        };
        return class_17;
    }(CurveTimeline1));
    var ShearTimeline = (function (_super) {
        __extends(class_18, _super);
        function class_18(frameCount, bezierCount, boneIndex) {
            var _this = _super.call(this, frameCount, bezierCount, Property.shearX + "|" + boneIndex, Property.shearY + "|" + boneIndex) || this;
            _this.boneIndex = 0;
            _this.boneIndex = boneIndex;
            return _this;
        }
        class_18.prototype.apply = function (skeleton, lastTime, time, events, alpha, blend, direction) {
            var bone = skeleton.bones[this.boneIndex];
            if (!bone.active)
                return;
            var frames = this.frames;
            if (time < frames[0]) {
                switch (blend) {
                    case 0:
                        bone.shearX = bone.data.shearX;
                        bone.shearY = bone.data.shearY;
                        return;
                    case 1:
                        bone.shearX += (bone.data.shearX - bone.shearX) * alpha;
                        bone.shearY += (bone.data.shearY - bone.shearY) * alpha;
                }
                return;
            }
            var x = 0, y = 0;
            var i = Timeline.search(frames, time, 3);
            var curveType = this.curves[i / 3];
            switch (curveType) {
                case 0:
                    var before = frames[i];
                    x = frames[i + 1];
                    y = frames[i + 2];
                    var t = (time - before) / (frames[i + 3] - before);
                    x += (frames[i + 3 + 1] - x) * t;
                    y += (frames[i + 3 + 2] - y) * t;
                    break;
                case 1:
                    x = frames[i + 1];
                    y = frames[i + 2];
                    break;
                default:
                    x = this.getBezierValue(time, i, 1, curveType - 2);
                    y = this.getBezierValue(time, i, 2, curveType + 18 - 2);
            }
            switch (blend) {
                case 0:
                    bone.shearX = bone.data.shearX + x * alpha;
                    bone.shearY = bone.data.shearY + y * alpha;
                    break;
                case 1:
                case 2:
                    bone.shearX += (bone.data.shearX + x - bone.shearX) * alpha;
                    bone.shearY += (bone.data.shearY + y - bone.shearY) * alpha;
                    break;
                case 3:
                    bone.shearX += x * alpha;
                    bone.shearY += y * alpha;
            }
        };
        return class_18;
    }(CurveTimeline2));
    var ShearXTimeline = (function (_super) {
        __extends(class_19, _super);
        function class_19(frameCount, bezierCount, boneIndex) {
            var _this = _super.call(this, frameCount, bezierCount, Property.shearX + "|" + boneIndex) || this;
            _this.boneIndex = 0;
            _this.boneIndex = boneIndex;
            return _this;
        }
        class_19.prototype.apply = function (skeleton, lastTime, time, events, alpha, blend, direction) {
            var bone = skeleton.bones[this.boneIndex];
            if (bone.active)
                bone.shearX = this.getRelativeValue(time, alpha, blend, bone.shearX, bone.data.shearX);
        };
        return class_19;
    }(CurveTimeline1));
    var ShearYTimeline = (function (_super) {
        __extends(class_20, _super);
        function class_20(frameCount, bezierCount, boneIndex) {
            var _this = _super.call(this, frameCount, bezierCount, Property.shearY + "|" + boneIndex) || this;
            _this.boneIndex = 0;
            _this.boneIndex = boneIndex;
            return _this;
        }
        class_20.prototype.apply = function (skeleton, lastTime, time, events, alpha, blend, direction) {
            var bone = skeleton.bones[this.boneIndex];
            if (bone.active)
                bone.shearY = this.getRelativeValue(time, alpha, blend, bone.shearY, bone.data.shearY);
        };
        return class_20;
    }(CurveTimeline1));
    var InheritTimeline = (function (_super) {
        __extends(class_21, _super);
        function class_21(frameCount, boneIndex) {
            var _this = _super.call(this, frameCount, [Property.inherit + "|" + boneIndex]) || this;
            _this.boneIndex = 0;
            _this.boneIndex = boneIndex;
            return _this;
        }
        class_21.prototype.getFrameEntries = function () {
            return 2;
        };
        class_21.prototype.setFrame = function (frame, time, inherit) {
            frame *= 2;
            this.frames[frame] = time;
            this.frames[frame + 1] = inherit;
        };
        class_21.prototype.apply = function (skeleton, lastTime, time, events, alpha, blend, direction) {
            var bone = skeleton.bones[this.boneIndex];
            if (!bone.active)
                return;
            if (direction == 1) {
                if (blend == 0)
                    bone.inherit = bone.data.inherit;
                return;
            }
            var frames = this.frames;
            if (time < frames[0]) {
                if (blend == 0 || blend == 1)
                    bone.inherit = bone.data.inherit;
                return;
            }
            bone.inherit = this.frames[Timeline.search(frames, time, 2) + 1];
        };
        return class_21;
    }(Timeline));
    var RGBATimeline = (function (_super) {
        __extends(class_22, _super);
        function class_22(frameCount, bezierCount, slotIndex) {
            var _this = _super.call(this, frameCount, bezierCount, [
                Property.rgb + "|" + slotIndex,
                Property.alpha + "|" + slotIndex
            ]) || this;
            _this.slotIndex = 0;
            _this.slotIndex = slotIndex;
            return _this;
        }
        class_22.prototype.getFrameEntries = function () {
            return 5;
        };
        class_22.prototype.setFrame = function (frame, time, r, g, b, a) {
            frame *= 5;
            this.frames[frame] = time;
            this.frames[frame + 1] = r;
            this.frames[frame + 2] = g;
            this.frames[frame + 3] = b;
            this.frames[frame + 4] = a;
        };
        class_22.prototype.apply = function (skeleton, lastTime, time, events, alpha, blend, direction) {
            var slot = skeleton.slots[this.slotIndex];
            if (!slot.bone.active)
                return;
            var frames = this.frames;
            var color = slot.color;
            if (time < frames[0]) {
                var setup = slot.data.color;
                switch (blend) {
                    case 0:
                        color.setFromColor(setup);
                        return;
                    case 1:
                        color.add((setup.r - color.r) * alpha, (setup.g - color.g) * alpha, (setup.b - color.b) * alpha, (setup.a - color.a) * alpha);
                }
                return;
            }
            var r = 0, g = 0, b = 0, a = 0;
            var i = Timeline.search(frames, time, 5);
            var curveType = this.curves[i / 5];
            switch (curveType) {
                case 0:
                    var before = frames[i];
                    r = frames[i + 1];
                    g = frames[i + 2];
                    b = frames[i + 3];
                    a = frames[i + 4];
                    var t = (time - before) / (frames[i + 5] - before);
                    r += (frames[i + 5 + 1] - r) * t;
                    g += (frames[i + 5 + 2] - g) * t;
                    b += (frames[i + 5 + 3] - b) * t;
                    a += (frames[i + 5 + 4] - a) * t;
                    break;
                case 1:
                    r = frames[i + 1];
                    g = frames[i + 2];
                    b = frames[i + 3];
                    a = frames[i + 4];
                    break;
                default:
                    r = this.getBezierValue(time, i, 1, curveType - 2);
                    g = this.getBezierValue(time, i, 2, curveType + 18 - 2);
                    b = this.getBezierValue(time, i, 3, curveType + 18 * 2 - 2);
                    a = this.getBezierValue(time, i, 4, curveType + 18 * 3 - 2);
            }
            if (alpha == 1)
                color.set(r, g, b, a);
            else {
                if (blend == 0)
                    color.setFromColor(slot.data.color);
                color.add((r - color.r) * alpha, (g - color.g) * alpha, (b - color.b) * alpha, (a - color.a) * alpha);
            }
        };
        return class_22;
    }(CurveTimeline));
    var RGBTimeline = (function (_super) {
        __extends(class_23, _super);
        function class_23(frameCount, bezierCount, slotIndex) {
            var _this = _super.call(this, frameCount, bezierCount, [
                Property.rgb + "|" + slotIndex
            ]) || this;
            _this.slotIndex = 0;
            _this.slotIndex = slotIndex;
            return _this;
        }
        class_23.prototype.getFrameEntries = function () {
            return 4;
        };
        class_23.prototype.setFrame = function (frame, time, r, g, b) {
            frame <<= 2;
            this.frames[frame] = time;
            this.frames[frame + 1] = r;
            this.frames[frame + 2] = g;
            this.frames[frame + 3] = b;
        };
        class_23.prototype.apply = function (skeleton, lastTime, time, events, alpha, blend, direction) {
            var slot = skeleton.slots[this.slotIndex];
            if (!slot.bone.active)
                return;
            var frames = this.frames;
            var color = slot.color;
            if (time < frames[0]) {
                var setup = slot.data.color;
                switch (blend) {
                    case 0:
                        color.r = setup.r;
                        color.g = setup.g;
                        color.b = setup.b;
                        return;
                    case 1:
                        color.r += (setup.r - color.r) * alpha;
                        color.g += (setup.g - color.g) * alpha;
                        color.b += (setup.b - color.b) * alpha;
                }
                return;
            }
            var r = 0, g = 0, b = 0;
            var i = Timeline.search(frames, time, 4);
            var curveType = this.curves[i >> 2];
            switch (curveType) {
                case 0:
                    var before = frames[i];
                    r = frames[i + 1];
                    g = frames[i + 2];
                    b = frames[i + 3];
                    var t = (time - before) / (frames[i + 4] - before);
                    r += (frames[i + 4 + 1] - r) * t;
                    g += (frames[i + 4 + 2] - g) * t;
                    b += (frames[i + 4 + 3] - b) * t;
                    break;
                case 1:
                    r = frames[i + 1];
                    g = frames[i + 2];
                    b = frames[i + 3];
                    break;
                default:
                    r = this.getBezierValue(time, i, 1, curveType - 2);
                    g = this.getBezierValue(time, i, 2, curveType + 18 - 2);
                    b = this.getBezierValue(time, i, 3, curveType + 18 * 2 - 2);
            }
            if (alpha == 1) {
                color.r = r;
                color.g = g;
                color.b = b;
            }
            else {
                if (blend == 0) {
                    var setup = slot.data.color;
                    color.r = setup.r;
                    color.g = setup.g;
                    color.b = setup.b;
                }
                color.r += (r - color.r) * alpha;
                color.g += (g - color.g) * alpha;
                color.b += (b - color.b) * alpha;
            }
        };
        return class_23;
    }(CurveTimeline));
    var AlphaTimeline = (function (_super) {
        __extends(class_24, _super);
        function class_24(frameCount, bezierCount, slotIndex) {
            var _this = _super.call(this, frameCount, bezierCount, Property.alpha + "|" + slotIndex) || this;
            _this.slotIndex = 0;
            _this.slotIndex = slotIndex;
            return _this;
        }
        class_24.prototype.apply = function (skeleton, lastTime, time, events, alpha, blend, direction) {
            var slot = skeleton.slots[this.slotIndex];
            if (!slot.bone.active)
                return;
            var color = slot.color;
            if (time < this.frames[0]) {
                var setup = slot.data.color;
                switch (blend) {
                    case 0:
                        color.a = setup.a;
                        return;
                    case 1:
                        color.a += (setup.a - color.a) * alpha;
                }
                return;
            }
            var a = this.getCurveValue(time);
            if (alpha == 1)
                color.a = a;
            else {
                if (blend == 0)
                    color.a = slot.data.color.a;
                color.a += (a - color.a) * alpha;
            }
        };
        return class_24;
    }(CurveTimeline1));
    var RGBA2Timeline = (function (_super) {
        __extends(class_25, _super);
        function class_25(frameCount, bezierCount, slotIndex) {
            var _this = _super.call(this, frameCount, bezierCount, [
                Property.rgb + "|" + slotIndex,
                Property.alpha + "|" + slotIndex,
                Property.rgb2 + "|" + slotIndex
            ]) || this;
            _this.slotIndex = 0;
            _this.slotIndex = slotIndex;
            return _this;
        }
        class_25.prototype.getFrameEntries = function () {
            return 8;
        };
        class_25.prototype.setFrame = function (frame, time, r, g, b, a, r2, g2, b2) {
            frame <<= 3;
            this.frames[frame] = time;
            this.frames[frame + 1] = r;
            this.frames[frame + 2] = g;
            this.frames[frame + 3] = b;
            this.frames[frame + 4] = a;
            this.frames[frame + 5] = r2;
            this.frames[frame + 6] = g2;
            this.frames[frame + 7] = b2;
        };
        class_25.prototype.apply = function (skeleton, lastTime, time, events, alpha, blend, direction) {
            var slot = skeleton.slots[this.slotIndex];
            if (!slot.bone.active)
                return;
            var frames = this.frames;
            var light = slot.color, dark = slot.darkColor;
            if (time < frames[0]) {
                var setupLight = slot.data.color, setupDark = slot.data.darkColor;
                switch (blend) {
                    case 0:
                        light.setFromColor(setupLight);
                        dark.r = setupDark.r;
                        dark.g = setupDark.g;
                        dark.b = setupDark.b;
                        return;
                    case 1:
                        light.add((setupLight.r - light.r) * alpha, (setupLight.g - light.g) * alpha, (setupLight.b - light.b) * alpha, (setupLight.a - light.a) * alpha);
                        dark.r += (setupDark.r - dark.r) * alpha;
                        dark.g += (setupDark.g - dark.g) * alpha;
                        dark.b += (setupDark.b - dark.b) * alpha;
                }
                return;
            }
            var r = 0, g = 0, b = 0, a = 0, r2 = 0, g2 = 0, b2 = 0;
            var i = Timeline.search(frames, time, 8);
            var curveType = this.curves[i >> 3];
            switch (curveType) {
                case 0:
                    var before = frames[i];
                    r = frames[i + 1];
                    g = frames[i + 2];
                    b = frames[i + 3];
                    a = frames[i + 4];
                    r2 = frames[i + 5];
                    g2 = frames[i + 6];
                    b2 = frames[i + 7];
                    var t = (time - before) / (frames[i + 8] - before);
                    r += (frames[i + 8 + 1] - r) * t;
                    g += (frames[i + 8 + 2] - g) * t;
                    b += (frames[i + 8 + 3] - b) * t;
                    a += (frames[i + 8 + 4] - a) * t;
                    r2 += (frames[i + 8 + 5] - r2) * t;
                    g2 += (frames[i + 8 + 6] - g2) * t;
                    b2 += (frames[i + 8 + 7] - b2) * t;
                    break;
                case 1:
                    r = frames[i + 1];
                    g = frames[i + 2];
                    b = frames[i + 3];
                    a = frames[i + 4];
                    r2 = frames[i + 5];
                    g2 = frames[i + 6];
                    b2 = frames[i + 7];
                    break;
                default:
                    r = this.getBezierValue(time, i, 1, curveType - 2);
                    g = this.getBezierValue(time, i, 2, curveType + 18 - 2);
                    b = this.getBezierValue(time, i, 3, curveType + 18 * 2 - 2);
                    a = this.getBezierValue(time, i, 4, curveType + 18 * 3 - 2);
                    r2 = this.getBezierValue(time, i, 5, curveType + 18 * 4 - 2);
                    g2 = this.getBezierValue(time, i, 6, curveType + 18 * 5 - 2);
                    b2 = this.getBezierValue(time, i, 7, curveType + 18 * 6 - 2);
            }
            if (alpha == 1) {
                light.set(r, g, b, a);
                dark.r = r2;
                dark.g = g2;
                dark.b = b2;
            }
            else {
                if (blend == 0) {
                    light.setFromColor(slot.data.color);
                    var setupDark = slot.data.darkColor;
                    dark.r = setupDark.r;
                    dark.g = setupDark.g;
                    dark.b = setupDark.b;
                }
                light.add((r - light.r) * alpha, (g - light.g) * alpha, (b - light.b) * alpha, (a - light.a) * alpha);
                dark.r += (r2 - dark.r) * alpha;
                dark.g += (g2 - dark.g) * alpha;
                dark.b += (b2 - dark.b) * alpha;
            }
        };
        return class_25;
    }(CurveTimeline));
    var RGB2Timeline = (function (_super) {
        __extends(class_26, _super);
        function class_26(frameCount, bezierCount, slotIndex) {
            var _this = _super.call(this, frameCount, bezierCount, [
                Property.rgb + "|" + slotIndex,
                Property.rgb2 + "|" + slotIndex
            ]) || this;
            _this.slotIndex = 0;
            _this.slotIndex = slotIndex;
            return _this;
        }
        class_26.prototype.getFrameEntries = function () {
            return 7;
        };
        class_26.prototype.setFrame = function (frame, time, r, g, b, r2, g2, b2) {
            frame *= 7;
            this.frames[frame] = time;
            this.frames[frame + 1] = r;
            this.frames[frame + 2] = g;
            this.frames[frame + 3] = b;
            this.frames[frame + 4] = r2;
            this.frames[frame + 5] = g2;
            this.frames[frame + 6] = b2;
        };
        class_26.prototype.apply = function (skeleton, lastTime, time, events, alpha, blend, direction) {
            var slot = skeleton.slots[this.slotIndex];
            if (!slot.bone.active)
                return;
            var frames = this.frames;
            var light = slot.color, dark = slot.darkColor;
            if (time < frames[0]) {
                var setupLight = slot.data.color, setupDark = slot.data.darkColor;
                switch (blend) {
                    case 0:
                        light.r = setupLight.r;
                        light.g = setupLight.g;
                        light.b = setupLight.b;
                        dark.r = setupDark.r;
                        dark.g = setupDark.g;
                        dark.b = setupDark.b;
                        return;
                    case 1:
                        light.r += (setupLight.r - light.r) * alpha;
                        light.g += (setupLight.g - light.g) * alpha;
                        light.b += (setupLight.b - light.b) * alpha;
                        dark.r += (setupDark.r - dark.r) * alpha;
                        dark.g += (setupDark.g - dark.g) * alpha;
                        dark.b += (setupDark.b - dark.b) * alpha;
                }
                return;
            }
            var r = 0, g = 0, b = 0, a = 0, r2 = 0, g2 = 0, b2 = 0;
            var i = Timeline.search(frames, time, 7);
            var curveType = this.curves[i / 7];
            switch (curveType) {
                case 0:
                    var before = frames[i];
                    r = frames[i + 1];
                    g = frames[i + 2];
                    b = frames[i + 3];
                    r2 = frames[i + 4];
                    g2 = frames[i + 5];
                    b2 = frames[i + 6];
                    var t = (time - before) / (frames[i + 7] - before);
                    r += (frames[i + 7 + 1] - r) * t;
                    g += (frames[i + 7 + 2] - g) * t;
                    b += (frames[i + 7 + 3] - b) * t;
                    r2 += (frames[i + 7 + 4] - r2) * t;
                    g2 += (frames[i + 7 + 5] - g2) * t;
                    b2 += (frames[i + 7 + 6] - b2) * t;
                    break;
                case 1:
                    r = frames[i + 1];
                    g = frames[i + 2];
                    b = frames[i + 3];
                    r2 = frames[i + 4];
                    g2 = frames[i + 5];
                    b2 = frames[i + 6];
                    break;
                default:
                    r = this.getBezierValue(time, i, 1, curveType - 2);
                    g = this.getBezierValue(time, i, 2, curveType + 18 - 2);
                    b = this.getBezierValue(time, i, 3, curveType + 18 * 2 - 2);
                    r2 = this.getBezierValue(time, i, 4, curveType + 18 * 3 - 2);
                    g2 = this.getBezierValue(time, i, 5, curveType + 18 * 4 - 2);
                    b2 = this.getBezierValue(time, i, 6, curveType + 18 * 5 - 2);
            }
            if (alpha == 1) {
                light.r = r;
                light.g = g;
                light.b = b;
                dark.r = r2;
                dark.g = g2;
                dark.b = b2;
            }
            else {
                if (blend == 0) {
                    var setupLight = slot.data.color, setupDark = slot.data.darkColor;
                    light.r = setupLight.r;
                    light.g = setupLight.g;
                    light.b = setupLight.b;
                    dark.r = setupDark.r;
                    dark.g = setupDark.g;
                    dark.b = setupDark.b;
                }
                light.r += (r - light.r) * alpha;
                light.g += (g - light.g) * alpha;
                light.b += (b - light.b) * alpha;
                dark.r += (r2 - dark.r) * alpha;
                dark.g += (g2 - dark.g) * alpha;
                dark.b += (b2 - dark.b) * alpha;
            }
        };
        return class_26;
    }(CurveTimeline));
    var AttachmentTimeline = (function (_super) {
        __extends(class_27, _super);
        function class_27(frameCount, slotIndex) {
            var _this = _super.call(this, frameCount, [
                Property.attachment + "|" + slotIndex
            ]) || this;
            _this.slotIndex = 0;
            _this.slotIndex = slotIndex;
            _this.attachmentNames = new Array(frameCount);
            return _this;
        }
        class_27.prototype.getFrameCount = function () {
            return this.frames.length;
        };
        class_27.prototype.setFrame = function (frame, time, attachmentName) {
            this.frames[frame] = time;
            this.attachmentNames[frame] = attachmentName;
        };
        class_27.prototype.apply = function (skeleton, lastTime, time, events, alpha, blend, direction) {
            var slot = skeleton.slots[this.slotIndex];
            if (!slot.bone.active)
                return;
            if (direction == 1) {
                if (blend == 0)
                    this.setAttachment(skeleton, slot, slot.data.attachmentName);
                return;
            }
            if (time < this.frames[0]) {
                if (blend == 0 || blend == 1)
                    this.setAttachment(skeleton, slot, slot.data.attachmentName);
                return;
            }
            this.setAttachment(skeleton, slot, this.attachmentNames[Timeline.search1(this.frames, time)]);
        };
        class_27.prototype.setAttachment = function (skeleton, slot, attachmentName) {
            slot.setAttachment(!attachmentName ? null : skeleton.getAttachment(this.slotIndex, attachmentName));
        };
        return class_27;
    }(Timeline));
    var DeformTimeline = (function (_super) {
        __extends(class_28, _super);
        function class_28(frameCount, bezierCount, slotIndex, attachment) {
            var _this = _super.call(this, frameCount, bezierCount, [
                Property.deform + "|" + slotIndex + "|" + attachment.id
            ]) || this;
            _this.slotIndex = 0;
            _this.slotIndex = slotIndex;
            _this.attachment = attachment;
            _this.vertices = new Array(frameCount);
            return _this;
        }
        class_28.prototype.getFrameCount = function () {
            return this.frames.length;
        };
        class_28.prototype.setFrame = function (frame, time, vertices) {
            this.frames[frame] = time;
            this.vertices[frame] = vertices;
        };
        class_28.prototype.setBezier = function (bezier, frame, value, time1, value1, cx1, cy1, cx2, cy2, time2, value2) {
            var curves = this.curves;
            var i = this.getFrameCount() + bezier * 18;
            if (value == 0)
                curves[frame] = 2 + i;
            var tmpx = (time1 - cx1 * 2 + cx2) * 0.03, tmpy = cy2 * 0.03 - cy1 * 0.06;
            var dddx = ((cx1 - cx2) * 3 - time1 + time2) * 6e-3, dddy = (cy1 - cy2 + 0.33333333) * 0.018;
            var ddx = tmpx * 2 + dddx, ddy = tmpy * 2 + dddy;
            var dx = (cx1 - time1) * 0.3 + tmpx + dddx * 0.16666667, dy = cy1 * 0.3 + tmpy + dddy * 0.16666667;
            var x = time1 + dx, y = dy;
            for (var n = i + 18; i < n; i += 2) {
                curves[i] = x;
                curves[i + 1] = y;
                dx += ddx;
                dy += ddy;
                ddx += dddx;
                ddy += dddy;
                x += dx;
                y += dy;
            }
        };
        class_28.prototype.getCurvePercent = function (time, frame) {
            var curves = this.curves;
            var i = curves[frame];
            switch (i) {
                case 0:
                    var x2 = this.frames[frame];
                    return (time - x2) / (this.frames[frame + this.getFrameEntries()] - x2);
                case 1:
                    return 0;
            }
            i -= 2;
            if (curves[i] > time) {
                var x2 = this.frames[frame];
                return curves[i + 1] * (time - x2) / (curves[i] - x2);
            }
            var n = i + 18;
            for (i += 2; i < n; i += 2) {
                if (curves[i] >= time) {
                    var x2 = curves[i - 2], y2 = curves[i - 1];
                    return y2 + (time - x2) / (curves[i] - x2) * (curves[i + 1] - y2);
                }
            }
            var x = curves[n - 2], y = curves[n - 1];
            return y + (1 - y) * (time - x) / (this.frames[frame + this.getFrameEntries()] - x);
        };
        class_28.prototype.apply = function (skeleton, lastTime, time, firedEvents, alpha, blend, direction) {
            var slot = skeleton.slots[this.slotIndex];
            if (!slot.bone.active)
                return;
            var slotAttachment = slot.getAttachment();
            if (!slotAttachment)
                return;
            if (!(slotAttachment instanceof VertexAttachment) || slotAttachment.timelineAttachment != this.attachment)
                return;
            var deform = slot.deform;
            if (deform.length == 0)
                blend = 0;
            var vertices = this.vertices;
            var vertexCount = vertices[0].length;
            var frames = this.frames;
            if (time < frames[0]) {
                switch (blend) {
                    case 0:
                        deform.length = 0;
                        return;
                    case 1:
                        if (alpha == 1) {
                            deform.length = 0;
                            return;
                        }
                        deform.length = vertexCount;
                        var vertexAttachment = slotAttachment;
                        if (!vertexAttachment.bones) {
                            var setupVertices = vertexAttachment.vertices;
                            for (var i = 0; i < vertexCount; i++)
                                deform[i] += (setupVertices[i] - deform[i]) * alpha;
                        }
                        else {
                            alpha = 1 - alpha;
                            for (var i = 0; i < vertexCount; i++)
                                deform[i] *= alpha;
                        }
                }
                return;
            }
            deform.length = vertexCount;
            if (time >= frames[frames.length - 1]) {
                var lastVertices = vertices[frames.length - 1];
                if (alpha == 1) {
                    if (blend == 3) {
                        var vertexAttachment = slotAttachment;
                        if (!vertexAttachment.bones) {
                            var setupVertices = vertexAttachment.vertices;
                            for (var i2 = 0; i2 < vertexCount; i2++)
                                deform[i2] += lastVertices[i2] - setupVertices[i2];
                        }
                        else {
                            for (var i2 = 0; i2 < vertexCount; i2++)
                                deform[i2] += lastVertices[i2];
                        }
                    }
                    else
                        Utils.arrayCopy(lastVertices, 0, deform, 0, vertexCount);
                }
                else {
                    switch (blend) {
                        case 0: {
                            var vertexAttachment2 = slotAttachment;
                            if (!vertexAttachment2.bones) {
                                var setupVertices = vertexAttachment2.vertices;
                                for (var i2 = 0; i2 < vertexCount; i2++) {
                                    var setup = setupVertices[i2];
                                    deform[i2] = setup + (lastVertices[i2] - setup) * alpha;
                                }
                            }
                            else {
                                for (var i2 = 0; i2 < vertexCount; i2++)
                                    deform[i2] = lastVertices[i2] * alpha;
                            }
                            break;
                        }
                        case 1:
                        case 2:
                            for (var i2 = 0; i2 < vertexCount; i2++)
                                deform[i2] += (lastVertices[i2] - deform[i2]) * alpha;
                            break;
                        case 3:
                            var vertexAttachment = slotAttachment;
                            if (!vertexAttachment.bones) {
                                var setupVertices = vertexAttachment.vertices;
                                for (var i2 = 0; i2 < vertexCount; i2++)
                                    deform[i2] += (lastVertices[i2] - setupVertices[i2]) * alpha;
                            }
                            else {
                                for (var i2 = 0; i2 < vertexCount; i2++)
                                    deform[i2] += lastVertices[i2] * alpha;
                            }
                    }
                }
                return;
            }
            var frame = Timeline.search1(frames, time);
            var percent = this.getCurvePercent(time, frame);
            var prevVertices = vertices[frame];
            var nextVertices = vertices[frame + 1];
            if (alpha == 1) {
                if (blend == 3) {
                    var vertexAttachment = slotAttachment;
                    if (!vertexAttachment.bones) {
                        var setupVertices = vertexAttachment.vertices;
                        for (var i2 = 0; i2 < vertexCount; i2++) {
                            var prev = prevVertices[i2];
                            deform[i2] += prev + (nextVertices[i2] - prev) * percent - setupVertices[i2];
                        }
                    }
                    else {
                        for (var i2 = 0; i2 < vertexCount; i2++) {
                            var prev = prevVertices[i2];
                            deform[i2] += prev + (nextVertices[i2] - prev) * percent;
                        }
                    }
                }
                else {
                    for (var i2 = 0; i2 < vertexCount; i2++) {
                        var prev = prevVertices[i2];
                        deform[i2] = prev + (nextVertices[i2] - prev) * percent;
                    }
                }
            }
            else {
                switch (blend) {
                    case 0: {
                        var vertexAttachment2 = slotAttachment;
                        if (!vertexAttachment2.bones) {
                            var setupVertices = vertexAttachment2.vertices;
                            for (var i2 = 0; i2 < vertexCount; i2++) {
                                var prev = prevVertices[i2], setup = setupVertices[i2];
                                deform[i2] = setup + (prev + (nextVertices[i2] - prev) * percent - setup) * alpha;
                            }
                        }
                        else {
                            for (var i2 = 0; i2 < vertexCount; i2++) {
                                var prev = prevVertices[i2];
                                deform[i2] = (prev + (nextVertices[i2] - prev) * percent) * alpha;
                            }
                        }
                        break;
                    }
                    case 1:
                    case 2:
                        for (var i2 = 0; i2 < vertexCount; i2++) {
                            var prev = prevVertices[i2];
                            deform[i2] += (prev + (nextVertices[i2] - prev) * percent - deform[i2]) * alpha;
                        }
                        break;
                    case 3:
                        var vertexAttachment = slotAttachment;
                        if (!vertexAttachment.bones) {
                            var setupVertices = vertexAttachment.vertices;
                            for (var i2 = 0; i2 < vertexCount; i2++) {
                                var prev = prevVertices[i2];
                                deform[i2] += (prev + (nextVertices[i2] - prev) * percent - setupVertices[i2]) * alpha;
                            }
                        }
                        else {
                            for (var i2 = 0; i2 < vertexCount; i2++) {
                                var prev = prevVertices[i2];
                                deform[i2] += (prev + (nextVertices[i2] - prev) * percent) * alpha;
                            }
                        }
                }
            }
        };
        return class_28;
    }(CurveTimeline));
    var EventTimeline = (_f = (function (_super) {
            __extends(_EventTimeline, _super);
            function _EventTimeline(frameCount) {
                var _this = _super.call(this, frameCount, _f.propertyIds) || this;
                _this.events = new Array(frameCount);
                return _this;
            }
            _EventTimeline.prototype.getFrameCount = function () {
                return this.frames.length;
            };
            _EventTimeline.prototype.setFrame = function (frame, event) {
                this.frames[frame] = event.time;
                this.events[frame] = event;
            };
            _EventTimeline.prototype.apply = function (skeleton, lastTime, time, firedEvents, alpha, blend, direction) {
                if (!firedEvents)
                    return;
                var frames = this.frames;
                var frameCount = this.frames.length;
                if (lastTime > time) {
                    this.apply(skeleton, lastTime, Number.MAX_VALUE, firedEvents, alpha, blend, direction);
                    lastTime = -1;
                }
                else if (lastTime >= frames[frameCount - 1])
                    return;
                if (time < frames[0])
                    return;
                var i = 0;
                if (lastTime < frames[0])
                    i = 0;
                else {
                    i = Timeline.search1(frames, lastTime) + 1;
                    var frameTime = frames[i];
                    while (i > 0) {
                        if (frames[i - 1] != frameTime)
                            break;
                        i--;
                    }
                }
                for (; i < frameCount && time >= frames[i]; i++)
                    firedEvents.push(this.events[i]);
            };
            return _EventTimeline;
        }(Timeline)),
        _f.propertyIds = ["" + Property.event],
        _f);
    var DrawOrderTimeline = (_g = (function (_super) {
            __extends(_DrawOrderTimeline, _super);
            function _DrawOrderTimeline(frameCount) {
                var _this = _super.call(this, frameCount, _g.propertyIds) || this;
                _this.drawOrders = new Array(frameCount);
                return _this;
            }
            _DrawOrderTimeline.prototype.getFrameCount = function () {
                return this.frames.length;
            };
            _DrawOrderTimeline.prototype.setFrame = function (frame, time, drawOrder) {
                this.frames[frame] = time;
                this.drawOrders[frame] = drawOrder;
            };
            _DrawOrderTimeline.prototype.apply = function (skeleton, lastTime, time, firedEvents, alpha, blend, direction) {
                if (direction == 1) {
                    if (blend == 0)
                        Utils.arrayCopy(skeleton.slots, 0, skeleton.drawOrder, 0, skeleton.slots.length);
                    return;
                }
                if (time < this.frames[0]) {
                    if (blend == 0 || blend == 1)
                        Utils.arrayCopy(skeleton.slots, 0, skeleton.drawOrder, 0, skeleton.slots.length);
                    return;
                }
                var idx = Timeline.search1(this.frames, time);
                var drawOrderToSetupIndex = this.drawOrders[idx];
                if (!drawOrderToSetupIndex)
                    Utils.arrayCopy(skeleton.slots, 0, skeleton.drawOrder, 0, skeleton.slots.length);
                else {
                    var drawOrder = skeleton.drawOrder;
                    var slots = skeleton.slots;
                    for (var i = 0, n = drawOrderToSetupIndex.length; i < n; i++)
                        drawOrder[i] = slots[drawOrderToSetupIndex[i]];
                }
            };
            return _DrawOrderTimeline;
        }(Timeline)),
        _g.propertyIds = ["" + Property.drawOrder],
        _g);
    var IkConstraintTimeline = (function (_super) {
        __extends(class_29, _super);
        function class_29(frameCount, bezierCount, ikConstraintIndex) {
            var _this = _super.call(this, frameCount, bezierCount, [
                Property.ikConstraint + "|" + ikConstraintIndex
            ]) || this;
            _this.constraintIndex = 0;
            _this.constraintIndex = ikConstraintIndex;
            return _this;
        }
        class_29.prototype.getFrameEntries = function () {
            return 6;
        };
        class_29.prototype.setFrame = function (frame, time, mix, softness, bendDirection, compress, stretch) {
            frame *= 6;
            this.frames[frame] = time;
            this.frames[frame + 1] = mix;
            this.frames[frame + 2] = softness;
            this.frames[frame + 3] = bendDirection;
            this.frames[frame + 4] = compress ? 1 : 0;
            this.frames[frame + 5] = stretch ? 1 : 0;
        };
        class_29.prototype.apply = function (skeleton, lastTime, time, firedEvents, alpha, blend, direction) {
            var constraint = skeleton.ikConstraints[this.constraintIndex];
            if (!constraint.active)
                return;
            var frames = this.frames;
            if (time < frames[0]) {
                switch (blend) {
                    case 0:
                        constraint.mix = constraint.data.mix;
                        constraint.softness = constraint.data.softness;
                        constraint.bendDirection = constraint.data.bendDirection;
                        constraint.compress = constraint.data.compress;
                        constraint.stretch = constraint.data.stretch;
                        return;
                    case 1:
                        constraint.mix += (constraint.data.mix - constraint.mix) * alpha;
                        constraint.softness += (constraint.data.softness - constraint.softness) * alpha;
                        constraint.bendDirection = constraint.data.bendDirection;
                        constraint.compress = constraint.data.compress;
                        constraint.stretch = constraint.data.stretch;
                }
                return;
            }
            var mix = 0, softness = 0;
            var i = Timeline.search(frames, time, 6);
            var curveType = this.curves[i / 6];
            switch (curveType) {
                case 0:
                    var before = frames[i];
                    mix = frames[i + 1];
                    softness = frames[i + 2];
                    var t = (time - before) / (frames[i + 6] - before);
                    mix += (frames[i + 6 + 1] - mix) * t;
                    softness += (frames[i + 6 + 2] - softness) * t;
                    break;
                case 1:
                    mix = frames[i + 1];
                    softness = frames[i + 2];
                    break;
                default:
                    mix = this.getBezierValue(time, i, 1, curveType - 2);
                    softness = this.getBezierValue(time, i, 2, curveType + 18 - 2);
            }
            if (blend == 0) {
                constraint.mix = constraint.data.mix + (mix - constraint.data.mix) * alpha;
                constraint.softness = constraint.data.softness + (softness - constraint.data.softness) * alpha;
                if (direction == 1) {
                    constraint.bendDirection = constraint.data.bendDirection;
                    constraint.compress = constraint.data.compress;
                    constraint.stretch = constraint.data.stretch;
                }
                else {
                    constraint.bendDirection = frames[i + 3];
                    constraint.compress = frames[i + 4] != 0;
                    constraint.stretch = frames[i + 5] != 0;
                }
            }
            else {
                constraint.mix += (mix - constraint.mix) * alpha;
                constraint.softness += (softness - constraint.softness) * alpha;
                if (direction == 0) {
                    constraint.bendDirection = frames[i + 3];
                    constraint.compress = frames[i + 4] != 0;
                    constraint.stretch = frames[i + 5] != 0;
                }
            }
        };
        return class_29;
    }(CurveTimeline));
    var TransformConstraintTimeline = (function (_super) {
        __extends(class_30, _super);
        function class_30(frameCount, bezierCount, transformConstraintIndex) {
            var _this = _super.call(this, frameCount, bezierCount, [
                Property.transformConstraint + "|" + transformConstraintIndex
            ]) || this;
            _this.constraintIndex = 0;
            _this.constraintIndex = transformConstraintIndex;
            return _this;
        }
        class_30.prototype.getFrameEntries = function () {
            return 7;
        };
        class_30.prototype.setFrame = function (frame, time, mixRotate, mixX, mixY, mixScaleX, mixScaleY, mixShearY) {
            var frames = this.frames;
            frame *= 7;
            frames[frame] = time;
            frames[frame + 1] = mixRotate;
            frames[frame + 2] = mixX;
            frames[frame + 3] = mixY;
            frames[frame + 4] = mixScaleX;
            frames[frame + 5] = mixScaleY;
            frames[frame + 6] = mixShearY;
        };
        class_30.prototype.apply = function (skeleton, lastTime, time, firedEvents, alpha, blend, direction) {
            var constraint = skeleton.transformConstraints[this.constraintIndex];
            if (!constraint.active)
                return;
            var frames = this.frames;
            if (time < frames[0]) {
                var data = constraint.data;
                switch (blend) {
                    case 0:
                        constraint.mixRotate = data.mixRotate;
                        constraint.mixX = data.mixX;
                        constraint.mixY = data.mixY;
                        constraint.mixScaleX = data.mixScaleX;
                        constraint.mixScaleY = data.mixScaleY;
                        constraint.mixShearY = data.mixShearY;
                        return;
                    case 1:
                        constraint.mixRotate += (data.mixRotate - constraint.mixRotate) * alpha;
                        constraint.mixX += (data.mixX - constraint.mixX) * alpha;
                        constraint.mixY += (data.mixY - constraint.mixY) * alpha;
                        constraint.mixScaleX += (data.mixScaleX - constraint.mixScaleX) * alpha;
                        constraint.mixScaleY += (data.mixScaleY - constraint.mixScaleY) * alpha;
                        constraint.mixShearY += (data.mixShearY - constraint.mixShearY) * alpha;
                }
                return;
            }
            var rotate, x, y, scaleX, scaleY, shearY;
            var i = Timeline.search(frames, time, 7);
            var curveType = this.curves[i / 7];
            switch (curveType) {
                case 0:
                    var before = frames[i];
                    rotate = frames[i + 1];
                    x = frames[i + 2];
                    y = frames[i + 3];
                    scaleX = frames[i + 4];
                    scaleY = frames[i + 5];
                    shearY = frames[i + 6];
                    var t = (time - before) / (frames[i + 7] - before);
                    rotate += (frames[i + 7 + 1] - rotate) * t;
                    x += (frames[i + 7 + 2] - x) * t;
                    y += (frames[i + 7 + 3] - y) * t;
                    scaleX += (frames[i + 7 + 4] - scaleX) * t;
                    scaleY += (frames[i + 7 + 5] - scaleY) * t;
                    shearY += (frames[i + 7 + 6] - shearY) * t;
                    break;
                case 1:
                    rotate = frames[i + 1];
                    x = frames[i + 2];
                    y = frames[i + 3];
                    scaleX = frames[i + 4];
                    scaleY = frames[i + 5];
                    shearY = frames[i + 6];
                    break;
                default:
                    rotate = this.getBezierValue(time, i, 1, curveType - 2);
                    x = this.getBezierValue(time, i, 2, curveType + 18 - 2);
                    y = this.getBezierValue(time, i, 3, curveType + 18 * 2 - 2);
                    scaleX = this.getBezierValue(time, i, 4, curveType + 18 * 3 - 2);
                    scaleY = this.getBezierValue(time, i, 5, curveType + 18 * 4 - 2);
                    shearY = this.getBezierValue(time, i, 6, curveType + 18 * 5 - 2);
            }
            if (blend == 0) {
                var data = constraint.data;
                constraint.mixRotate = data.mixRotate + (rotate - data.mixRotate) * alpha;
                constraint.mixX = data.mixX + (x - data.mixX) * alpha;
                constraint.mixY = data.mixY + (y - data.mixY) * alpha;
                constraint.mixScaleX = data.mixScaleX + (scaleX - data.mixScaleX) * alpha;
                constraint.mixScaleY = data.mixScaleY + (scaleY - data.mixScaleY) * alpha;
                constraint.mixShearY = data.mixShearY + (shearY - data.mixShearY) * alpha;
            }
            else {
                constraint.mixRotate += (rotate - constraint.mixRotate) * alpha;
                constraint.mixX += (x - constraint.mixX) * alpha;
                constraint.mixY += (y - constraint.mixY) * alpha;
                constraint.mixScaleX += (scaleX - constraint.mixScaleX) * alpha;
                constraint.mixScaleY += (scaleY - constraint.mixScaleY) * alpha;
                constraint.mixShearY += (shearY - constraint.mixShearY) * alpha;
            }
        };
        return class_30;
    }(CurveTimeline));
    var PathConstraintPositionTimeline = (function (_super) {
        __extends(class_31, _super);
        function class_31(frameCount, bezierCount, pathConstraintIndex) {
            var _this = _super.call(this, frameCount, bezierCount, Property.pathConstraintPosition + "|" + pathConstraintIndex) || this;
            _this.constraintIndex = 0;
            _this.constraintIndex = pathConstraintIndex;
            return _this;
        }
        class_31.prototype.apply = function (skeleton, lastTime, time, firedEvents, alpha, blend, direction) {
            var constraint = skeleton.pathConstraints[this.constraintIndex];
            if (constraint.active)
                constraint.position = this.getAbsoluteValue(time, alpha, blend, constraint.position, constraint.data.position);
        };
        return class_31;
    }(CurveTimeline1));
    var PathConstraintSpacingTimeline = (function (_super) {
        __extends(class_32, _super);
        function class_32(frameCount, bezierCount, pathConstraintIndex) {
            var _this = _super.call(this, frameCount, bezierCount, Property.pathConstraintSpacing + "|" + pathConstraintIndex) || this;
            _this.constraintIndex = 0;
            _this.constraintIndex = pathConstraintIndex;
            return _this;
        }
        class_32.prototype.apply = function (skeleton, lastTime, time, firedEvents, alpha, blend, direction) {
            var constraint = skeleton.pathConstraints[this.constraintIndex];
            if (constraint.active)
                constraint.spacing = this.getAbsoluteValue(time, alpha, blend, constraint.spacing, constraint.data.spacing);
        };
        return class_32;
    }(CurveTimeline1));
    var PathConstraintMixTimeline = (function (_super) {
        __extends(class_33, _super);
        function class_33(frameCount, bezierCount, pathConstraintIndex) {
            var _this = _super.call(this, frameCount, bezierCount, [
                Property.pathConstraintMix + "|" + pathConstraintIndex
            ]) || this;
            _this.constraintIndex = 0;
            _this.constraintIndex = pathConstraintIndex;
            return _this;
        }
        class_33.prototype.getFrameEntries = function () {
            return 4;
        };
        class_33.prototype.setFrame = function (frame, time, mixRotate, mixX, mixY) {
            var frames = this.frames;
            frame <<= 2;
            frames[frame] = time;
            frames[frame + 1] = mixRotate;
            frames[frame + 2] = mixX;
            frames[frame + 3] = mixY;
        };
        class_33.prototype.apply = function (skeleton, lastTime, time, firedEvents, alpha, blend, direction) {
            var constraint = skeleton.pathConstraints[this.constraintIndex];
            if (!constraint.active)
                return;
            var frames = this.frames;
            if (time < frames[0]) {
                switch (blend) {
                    case 0:
                        constraint.mixRotate = constraint.data.mixRotate;
                        constraint.mixX = constraint.data.mixX;
                        constraint.mixY = constraint.data.mixY;
                        return;
                    case 1:
                        constraint.mixRotate += (constraint.data.mixRotate - constraint.mixRotate) * alpha;
                        constraint.mixX += (constraint.data.mixX - constraint.mixX) * alpha;
                        constraint.mixY += (constraint.data.mixY - constraint.mixY) * alpha;
                }
                return;
            }
            var rotate, x, y;
            var i = Timeline.search(frames, time, 4);
            var curveType = this.curves[i >> 2];
            switch (curveType) {
                case 0:
                    var before = frames[i];
                    rotate = frames[i + 1];
                    x = frames[i + 2];
                    y = frames[i + 3];
                    var t = (time - before) / (frames[i + 4] - before);
                    rotate += (frames[i + 4 + 1] - rotate) * t;
                    x += (frames[i + 4 + 2] - x) * t;
                    y += (frames[i + 4 + 3] - y) * t;
                    break;
                case 1:
                    rotate = frames[i + 1];
                    x = frames[i + 2];
                    y = frames[i + 3];
                    break;
                default:
                    rotate = this.getBezierValue(time, i, 1, curveType - 2);
                    x = this.getBezierValue(time, i, 2, curveType + 18 - 2);
                    y = this.getBezierValue(time, i, 3, curveType + 18 * 2 - 2);
            }
            if (blend == 0) {
                var data = constraint.data;
                constraint.mixRotate = data.mixRotate + (rotate - data.mixRotate) * alpha;
                constraint.mixX = data.mixX + (x - data.mixX) * alpha;
                constraint.mixY = data.mixY + (y - data.mixY) * alpha;
            }
            else {
                constraint.mixRotate += (rotate - constraint.mixRotate) * alpha;
                constraint.mixX += (x - constraint.mixX) * alpha;
                constraint.mixY += (y - constraint.mixY) * alpha;
            }
        };
        return class_33;
    }(CurveTimeline));
    var PhysicsConstraintTimeline = (function (_super) {
        __extends(class_34, _super);
        function class_34(frameCount, bezierCount, physicsConstraintIndex, property) {
            var _this = _super.call(this, frameCount, bezierCount, property + "|" + physicsConstraintIndex) || this;
            _this.constraintIndex = 0;
            _this.constraintIndex = physicsConstraintIndex;
            return _this;
        }
        class_34.prototype.apply = function (skeleton, lastTime, time, firedEvents, alpha, blend, direction) {
            var e_2, _q;
            var constraint;
            if (this.constraintIndex == -1) {
                var value = time >= this.frames[0] ? this.getCurveValue(time) : 0;
                try {
                    for (var _r = __values(skeleton.physicsConstraints), _s = _r.next(); !_s.done; _s = _r.next()) {
                        var constraint2 = _s.value;
                        if (constraint2.active && this.global(constraint2.data))
                            this.set(constraint2, this.getAbsoluteValue2(time, alpha, blend, this.get(constraint2), this.setup(constraint2), value));
                    }
                }
                catch (e_2_1) { e_2 = { error: e_2_1 }; }
                finally {
                    try {
                        if (_s && !_s.done && (_q = _r.return)) _q.call(_r);
                    }
                    finally { if (e_2) throw e_2.error; }
                }
            }
            else {
                constraint = skeleton.physicsConstraints[this.constraintIndex];
                if (constraint.active)
                    this.set(constraint, this.getAbsoluteValue(time, alpha, blend, this.get(constraint), this.setup(constraint)));
            }
        };
        return class_34;
    }(CurveTimeline1));
    var PhysicsConstraintInertiaTimeline = (function (_super) {
        __extends(PhysicsConstraintInertiaTimeline, _super);
        function PhysicsConstraintInertiaTimeline(frameCount, bezierCount, physicsConstraintIndex) {
            return _super.call(this, frameCount, bezierCount, physicsConstraintIndex, Property.physicsConstraintInertia) || this;
        }
        PhysicsConstraintInertiaTimeline.prototype.setup = function (constraint) {
            return constraint.data.inertia;
        };
        PhysicsConstraintInertiaTimeline.prototype.get = function (constraint) {
            return constraint.inertia;
        };
        PhysicsConstraintInertiaTimeline.prototype.set = function (constraint, value) {
            constraint.inertia = value;
        };
        PhysicsConstraintInertiaTimeline.prototype.global = function (constraint) {
            return constraint.inertiaGlobal;
        };
        return PhysicsConstraintInertiaTimeline;
    }(PhysicsConstraintTimeline));
    var PhysicsConstraintStrengthTimeline = (function (_super) {
        __extends(PhysicsConstraintStrengthTimeline, _super);
        function PhysicsConstraintStrengthTimeline(frameCount, bezierCount, physicsConstraintIndex) {
            return _super.call(this, frameCount, bezierCount, physicsConstraintIndex, Property.physicsConstraintStrength) || this;
        }
        PhysicsConstraintStrengthTimeline.prototype.setup = function (constraint) {
            return constraint.data.strength;
        };
        PhysicsConstraintStrengthTimeline.prototype.get = function (constraint) {
            return constraint.strength;
        };
        PhysicsConstraintStrengthTimeline.prototype.set = function (constraint, value) {
            constraint.strength = value;
        };
        PhysicsConstraintStrengthTimeline.prototype.global = function (constraint) {
            return constraint.strengthGlobal;
        };
        return PhysicsConstraintStrengthTimeline;
    }(PhysicsConstraintTimeline));
    var PhysicsConstraintDampingTimeline = (function (_super) {
        __extends(PhysicsConstraintDampingTimeline, _super);
        function PhysicsConstraintDampingTimeline(frameCount, bezierCount, physicsConstraintIndex) {
            return _super.call(this, frameCount, bezierCount, physicsConstraintIndex, Property.physicsConstraintDamping) || this;
        }
        PhysicsConstraintDampingTimeline.prototype.setup = function (constraint) {
            return constraint.data.damping;
        };
        PhysicsConstraintDampingTimeline.prototype.get = function (constraint) {
            return constraint.damping;
        };
        PhysicsConstraintDampingTimeline.prototype.set = function (constraint, value) {
            constraint.damping = value;
        };
        PhysicsConstraintDampingTimeline.prototype.global = function (constraint) {
            return constraint.dampingGlobal;
        };
        return PhysicsConstraintDampingTimeline;
    }(PhysicsConstraintTimeline));
    var PhysicsConstraintMassTimeline = (function (_super) {
        __extends(PhysicsConstraintMassTimeline, _super);
        function PhysicsConstraintMassTimeline(frameCount, bezierCount, physicsConstraintIndex) {
            return _super.call(this, frameCount, bezierCount, physicsConstraintIndex, Property.physicsConstraintMass) || this;
        }
        PhysicsConstraintMassTimeline.prototype.setup = function (constraint) {
            return 1 / constraint.data.massInverse;
        };
        PhysicsConstraintMassTimeline.prototype.get = function (constraint) {
            return 1 / constraint.massInverse;
        };
        PhysicsConstraintMassTimeline.prototype.set = function (constraint, value) {
            constraint.massInverse = 1 / value;
        };
        PhysicsConstraintMassTimeline.prototype.global = function (constraint) {
            return constraint.massGlobal;
        };
        return PhysicsConstraintMassTimeline;
    }(PhysicsConstraintTimeline));
    var PhysicsConstraintWindTimeline = (function (_super) {
        __extends(PhysicsConstraintWindTimeline, _super);
        function PhysicsConstraintWindTimeline(frameCount, bezierCount, physicsConstraintIndex) {
            return _super.call(this, frameCount, bezierCount, physicsConstraintIndex, Property.physicsConstraintWind) || this;
        }
        PhysicsConstraintWindTimeline.prototype.setup = function (constraint) {
            return constraint.data.wind;
        };
        PhysicsConstraintWindTimeline.prototype.get = function (constraint) {
            return constraint.wind;
        };
        PhysicsConstraintWindTimeline.prototype.set = function (constraint, value) {
            constraint.wind = value;
        };
        PhysicsConstraintWindTimeline.prototype.global = function (constraint) {
            return constraint.windGlobal;
        };
        return PhysicsConstraintWindTimeline;
    }(PhysicsConstraintTimeline));
    var PhysicsConstraintGravityTimeline = (function (_super) {
        __extends(PhysicsConstraintGravityTimeline, _super);
        function PhysicsConstraintGravityTimeline(frameCount, bezierCount, physicsConstraintIndex) {
            return _super.call(this, frameCount, bezierCount, physicsConstraintIndex, Property.physicsConstraintGravity) || this;
        }
        PhysicsConstraintGravityTimeline.prototype.setup = function (constraint) {
            return constraint.data.gravity;
        };
        PhysicsConstraintGravityTimeline.prototype.get = function (constraint) {
            return constraint.gravity;
        };
        PhysicsConstraintGravityTimeline.prototype.set = function (constraint, value) {
            constraint.gravity = value;
        };
        PhysicsConstraintGravityTimeline.prototype.global = function (constraint) {
            return constraint.gravityGlobal;
        };
        return PhysicsConstraintGravityTimeline;
    }(PhysicsConstraintTimeline));
    var PhysicsConstraintMixTimeline = (function (_super) {
        __extends(PhysicsConstraintMixTimeline, _super);
        function PhysicsConstraintMixTimeline(frameCount, bezierCount, physicsConstraintIndex) {
            return _super.call(this, frameCount, bezierCount, physicsConstraintIndex, Property.physicsConstraintMix) || this;
        }
        PhysicsConstraintMixTimeline.prototype.setup = function (constraint) {
            return constraint.data.mix;
        };
        PhysicsConstraintMixTimeline.prototype.get = function (constraint) {
            return constraint.mix;
        };
        PhysicsConstraintMixTimeline.prototype.set = function (constraint, value) {
            constraint.mix = value;
        };
        PhysicsConstraintMixTimeline.prototype.global = function (constraint) {
            return constraint.mixGlobal;
        };
        return PhysicsConstraintMixTimeline;
    }(PhysicsConstraintTimeline));
    var PhysicsConstraintResetTimeline = (_h = (function (_super) {
            __extends(_PhysicsConstraintResetTimeline, _super);
            function _PhysicsConstraintResetTimeline(frameCount, physicsConstraintIndex) {
                var _this = _super.call(this, frameCount, _h.propertyIds) || this;
                _this.constraintIndex = physicsConstraintIndex;
                return _this;
            }
            _PhysicsConstraintResetTimeline.prototype.getFrameCount = function () {
                return this.frames.length;
            };
            _PhysicsConstraintResetTimeline.prototype.setFrame = function (frame, time) {
                this.frames[frame] = time;
            };
            _PhysicsConstraintResetTimeline.prototype.apply = function (skeleton, lastTime, time, firedEvents, alpha, blend, direction) {
                var e_3, _q;
                var constraint;
                if (this.constraintIndex != -1) {
                    constraint = skeleton.physicsConstraints[this.constraintIndex];
                    if (!constraint.active)
                        return;
                }
                var frames = this.frames;
                if (lastTime > time) {
                    this.apply(skeleton, lastTime, Number.MAX_VALUE, [], alpha, blend, direction);
                    lastTime = -1;
                }
                else if (lastTime >= frames[frames.length - 1])
                    return;
                if (time < frames[0])
                    return;
                if (lastTime < frames[0] || time >= frames[Timeline.search1(frames, lastTime) + 1]) {
                    if (constraint != null)
                        constraint.reset();
                    else {
                        try {
                            for (var _r = __values(skeleton.physicsConstraints), _s = _r.next(); !_s.done; _s = _r.next()) {
                                var constraint2 = _s.value;
                                if (constraint2.active)
                                    constraint2.reset();
                            }
                        }
                        catch (e_3_1) { e_3 = { error: e_3_1 }; }
                        finally {
                            try {
                                if (_s && !_s.done && (_q = _r.return)) _q.call(_r);
                            }
                            finally { if (e_3) throw e_3.error; }
                        }
                    }
                }
            };
            return _PhysicsConstraintResetTimeline;
        }(Timeline)),
        _h.propertyIds = [Property.physicsConstraintReset.toString()],
        _h);
    var SequenceTimeline = (_j = (function (_super) {
            __extends(_SequenceTimeline, _super);
            function _SequenceTimeline(frameCount, slotIndex, attachment) {
                var _this = _super.call(this, frameCount, [
                    Property.sequence + "|" + slotIndex + "|" + attachment.sequence.id
                ]) || this;
                _this.slotIndex = slotIndex;
                _this.attachment = attachment;
                return _this;
            }
            _SequenceTimeline.prototype.getFrameEntries = function () {
                return _j.ENTRIES;
            };
            _SequenceTimeline.prototype.getSlotIndex = function () {
                return this.slotIndex;
            };
            _SequenceTimeline.prototype.getAttachment = function () {
                return this.attachment;
            };
            _SequenceTimeline.prototype.setFrame = function (frame, time, mode, index, delay) {
                var frames = this.frames;
                frame *= _j.ENTRIES;
                frames[frame] = time;
                frames[frame + _j.MODE] = mode | index << 4;
                frames[frame + _j.DELAY] = delay;
            };
            _SequenceTimeline.prototype.apply = function (skeleton, lastTime, time, events, alpha, blend, direction) {
                var slot = skeleton.slots[this.slotIndex];
                if (!slot.bone.active)
                    return;
                var slotAttachment = slot.attachment;
                var attachment = this.attachment;
                if (slotAttachment != attachment) {
                    if (!(slotAttachment instanceof VertexAttachment) || slotAttachment.timelineAttachment != attachment)
                        return;
                }
                if (direction == 1) {
                    if (blend == 0)
                        slot.sequenceIndex = -1;
                    return;
                }
                var frames = this.frames;
                if (time < frames[0]) {
                    if (blend == 0 || blend == 1)
                        slot.sequenceIndex = -1;
                    return;
                }
                var i = Timeline.search(frames, time, _j.ENTRIES);
                var before = frames[i];
                var modeAndIndex = frames[i + _j.MODE];
                var delay = frames[i + _j.DELAY];
                if (!this.attachment.sequence)
                    return;
                var index = modeAndIndex >> 4, count = this.attachment.sequence.regions.length;
                var mode = SequenceModeValues[modeAndIndex & 15];
                if (mode != 0) {
                    index += (time - before) / delay + 1e-5 | 0;
                    switch (mode) {
                        case 1:
                            index = Math.min(count - 1, index);
                            break;
                        case 2:
                            index %= count;
                            break;
                        case 3: {
                            var n = (count << 1) - 2;
                            index = n == 0 ? 0 : index % n;
                            if (index >= count)
                                index = n - index;
                            break;
                        }
                        case 4:
                            index = Math.max(count - 1 - index, 0);
                            break;
                        case 5:
                            index = count - 1 - index % count;
                            break;
                        case 6: {
                            var n = (count << 1) - 2;
                            index = n == 0 ? 0 : (index + count - 1) % n;
                            if (index >= count)
                                index = n - index;
                        }
                    }
                }
                slot.sequenceIndex = index;
            };
            return _SequenceTimeline;
        }(Timeline)),
        _j.ENTRIES = 3,
        _j.MODE = 1,
        _j.DELAY = 2,
        _j);
    var AnimationState = (_k = (function () {
            function _AnimationState(data) {
                this.tracks = new Array();
                this.timeScale = 1;
                this.unkeyedState = 0;
                this.events = new Array();
                this.listeners = new Array();
                this.queue = new EventQueue(this);
                this.propertyIDs = new StringSet();
                this.animationsChanged = false;
                this.trackEntryPool = new Pool(function () { return new TrackEntry(); });
                this.data = data;
            }
            _AnimationState.emptyAnimation = function () {
                return _k._emptyAnimation;
            };
            _AnimationState.prototype.update = function (delta) {
                delta *= this.timeScale;
                var tracks = this.tracks;
                for (var i = 0, n = tracks.length; i < n; i++) {
                    var current = tracks[i];
                    if (!current)
                        continue;
                    current.animationLast = current.nextAnimationLast;
                    current.trackLast = current.nextTrackLast;
                    var currentDelta = delta * current.timeScale;
                    if (current.delay > 0) {
                        current.delay -= currentDelta;
                        if (current.delay > 0)
                            continue;
                        currentDelta = -current.delay;
                        current.delay = 0;
                    }
                    var next = current.next;
                    if (next) {
                        var nextTime = current.trackLast - next.delay;
                        if (nextTime >= 0) {
                            next.delay = 0;
                            next.trackTime += current.timeScale == 0 ? 0 : (nextTime / current.timeScale + delta) * next.timeScale;
                            current.trackTime += currentDelta;
                            this.setCurrent(i, next, true);
                            while (next.mixingFrom) {
                                next.mixTime += delta;
                                next = next.mixingFrom;
                            }
                            continue;
                        }
                    }
                    else if (current.trackLast >= current.trackEnd && !current.mixingFrom) {
                        tracks[i] = null;
                        this.queue.end(current);
                        this.clearNext(current);
                        continue;
                    }
                    if (current.mixingFrom && this.updateMixingFrom(current, delta)) {
                        var from = current.mixingFrom;
                        current.mixingFrom = null;
                        if (from)
                            from.mixingTo = null;
                        while (from) {
                            this.queue.end(from);
                            from = from.mixingFrom;
                        }
                    }
                    current.trackTime += currentDelta;
                }
                this.queue.drain();
            };
            _AnimationState.prototype.updateMixingFrom = function (to, delta) {
                var from = to.mixingFrom;
                if (!from)
                    return true;
                var finished = this.updateMixingFrom(from, delta);
                from.animationLast = from.nextAnimationLast;
                from.trackLast = from.nextTrackLast;
                if (to.nextTrackLast != -1 && to.mixTime >= to.mixDuration) {
                    if (from.totalAlpha == 0 || to.mixDuration == 0) {
                        to.mixingFrom = from.mixingFrom;
                        if (from.mixingFrom != null)
                            from.mixingFrom.mixingTo = to;
                        to.interruptAlpha = from.interruptAlpha;
                        this.queue.end(from);
                    }
                    return finished;
                }
                from.trackTime += delta * from.timeScale;
                to.mixTime += delta;
                return false;
            };
            _AnimationState.prototype.apply = function (skeleton) {
                if (!skeleton)
                    throw new Error("skeleton cannot be null.");
                if (this.animationsChanged)
                    this._animationsChanged();
                var events = this.events;
                var tracks = this.tracks;
                var applied = false;
                for (var i2 = 0, n2 = tracks.length; i2 < n2; i2++) {
                    var current = tracks[i2];
                    if (!current || current.delay > 0)
                        continue;
                    applied = true;
                    var blend = i2 == 0 ? 1 : current.mixBlend;
                    var alpha = current.alpha;
                    if (current.mixingFrom)
                        alpha *= this.applyMixingFrom(current, skeleton, blend);
                    else if (current.trackTime >= current.trackEnd && !current.next)
                        alpha = 0;
                    var attachments = alpha >= current.alphaAttachmentThreshold;
                    var animationLast = current.animationLast, animationTime = current.getAnimationTime(), applyTime = animationTime;
                    var applyEvents = events;
                    if (current.reverse) {
                        applyTime = current.animation.duration - applyTime;
                        applyEvents = null;
                    }
                    var timelines = current.animation.timelines;
                    var timelineCount = timelines.length;
                    if (i2 == 0 && alpha == 1 || blend == 3) {
                        if (i2 == 0)
                            attachments = true;
                        for (var ii = 0; ii < timelineCount; ii++) {
                            Utils.webkit602BugfixHelper(alpha, blend);
                            var timeline = timelines[ii];
                            if (timeline instanceof AttachmentTimeline)
                                this.applyAttachmentTimeline(timeline, skeleton, applyTime, blend, attachments);
                            else
                                timeline.apply(skeleton, animationLast, applyTime, applyEvents, alpha, blend, 0);
                        }
                    }
                    else {
                        var timelineMode = current.timelineMode;
                        var shortestRotation = current.shortestRotation;
                        var firstFrame = !shortestRotation && current.timelinesRotation.length != timelineCount << 1;
                        if (firstFrame)
                            current.timelinesRotation.length = timelineCount << 1;
                        for (var ii = 0; ii < timelineCount; ii++) {
                            var timeline2 = timelines[ii];
                            var timelineBlend = timelineMode[ii] == SUBSEQUENT ? blend : 0;
                            if (!shortestRotation && timeline2 instanceof RotateTimeline) {
                                this.applyRotateTimeline(timeline2, skeleton, applyTime, alpha, timelineBlend, current.timelinesRotation, ii << 1, firstFrame);
                            }
                            else if (timeline2 instanceof AttachmentTimeline) {
                                this.applyAttachmentTimeline(timeline2, skeleton, applyTime, blend, attachments);
                            }
                            else {
                                Utils.webkit602BugfixHelper(alpha, blend);
                                timeline2.apply(skeleton, animationLast, applyTime, applyEvents, alpha, timelineBlend, 0);
                            }
                        }
                    }
                    this.queueEvents(current, animationTime);
                    events.length = 0;
                    current.nextAnimationLast = animationTime;
                    current.nextTrackLast = current.trackTime;
                }
                var setupState = this.unkeyedState + SETUP;
                var slots = skeleton.slots;
                for (var i = 0, n = skeleton.slots.length; i < n; i++) {
                    var slot = slots[i];
                    if (slot.attachmentState == setupState) {
                        var attachmentName = slot.data.attachmentName;
                        slot.setAttachment(!attachmentName ? null : skeleton.getAttachment(slot.data.index, attachmentName));
                    }
                }
                this.unkeyedState += 2;
                this.queue.drain();
                return applied;
            };
            _AnimationState.prototype.applyMixingFrom = function (to, skeleton, blend) {
                var from = to.mixingFrom;
                if (from.mixingFrom)
                    this.applyMixingFrom(from, skeleton, blend);
                var mix = 0;
                if (to.mixDuration == 0) {
                    mix = 1;
                    if (blend == 1)
                        blend = 0;
                }
                else {
                    mix = to.mixTime / to.mixDuration;
                    if (mix > 1)
                        mix = 1;
                    if (blend != 1)
                        blend = from.mixBlend;
                }
                var attachments = mix < from.mixAttachmentThreshold, drawOrder = mix < from.mixDrawOrderThreshold;
                var timelines = from.animation.timelines;
                var timelineCount = timelines.length;
                var alphaHold = from.alpha * to.interruptAlpha, alphaMix = alphaHold * (1 - mix);
                var animationLast = from.animationLast, animationTime = from.getAnimationTime(), applyTime = animationTime;
                var events = null;
                if (from.reverse)
                    applyTime = from.animation.duration - applyTime;
                else if (mix < from.eventThreshold)
                    events = this.events;
                if (blend == 3) {
                    for (var i = 0; i < timelineCount; i++)
                        timelines[i].apply(skeleton, animationLast, applyTime, events, alphaMix, blend, 1);
                }
                else {
                    var timelineMode = from.timelineMode;
                    var timelineHoldMix = from.timelineHoldMix;
                    var shortestRotation = from.shortestRotation;
                    var firstFrame = !shortestRotation && from.timelinesRotation.length != timelineCount << 1;
                    if (firstFrame)
                        from.timelinesRotation.length = timelineCount << 1;
                    from.totalAlpha = 0;
                    for (var i = 0; i < timelineCount; i++) {
                        var timeline = timelines[i];
                        var direction = 1;
                        var timelineBlend = void 0;
                        var alpha = 0;
                        switch (timelineMode[i]) {
                            case SUBSEQUENT:
                                if (!drawOrder && timeline instanceof DrawOrderTimeline)
                                    continue;
                                timelineBlend = blend;
                                alpha = alphaMix;
                                break;
                            case FIRST:
                                timelineBlend = 0;
                                alpha = alphaMix;
                                break;
                            case HOLD_SUBSEQUENT:
                                timelineBlend = blend;
                                alpha = alphaHold;
                                break;
                            case HOLD_FIRST:
                                timelineBlend = 0;
                                alpha = alphaHold;
                                break;
                            default:
                                timelineBlend = 0;
                                var holdMix = timelineHoldMix[i];
                                alpha = alphaHold * Math.max(0, 1 - holdMix.mixTime / holdMix.mixDuration);
                                break;
                        }
                        from.totalAlpha += alpha;
                        if (!shortestRotation && timeline instanceof RotateTimeline)
                            this.applyRotateTimeline(timeline, skeleton, applyTime, alpha, timelineBlend, from.timelinesRotation, i << 1, firstFrame);
                        else if (timeline instanceof AttachmentTimeline)
                            this.applyAttachmentTimeline(timeline, skeleton, applyTime, timelineBlend, attachments && alpha >= from.alphaAttachmentThreshold);
                        else {
                            Utils.webkit602BugfixHelper(alpha, blend);
                            if (drawOrder && timeline instanceof DrawOrderTimeline && timelineBlend == 0)
                                direction = 0;
                            timeline.apply(skeleton, animationLast, applyTime, events, alpha, timelineBlend, direction);
                        }
                    }
                }
                if (to.mixDuration > 0)
                    this.queueEvents(from, animationTime);
                this.events.length = 0;
                from.nextAnimationLast = animationTime;
                from.nextTrackLast = from.trackTime;
                return mix;
            };
            _AnimationState.prototype.applyAttachmentTimeline = function (timeline, skeleton, time, blend, attachments) {
                var slot = skeleton.slots[timeline.slotIndex];
                if (!slot.bone.active)
                    return;
                if (time < timeline.frames[0]) {
                    if (blend == 0 || blend == 1)
                        this.setAttachment(skeleton, slot, slot.data.attachmentName, attachments);
                }
                else
                    this.setAttachment(skeleton, slot, timeline.attachmentNames[Timeline.search1(timeline.frames, time)], attachments);
                if (slot.attachmentState <= this.unkeyedState)
                    slot.attachmentState = this.unkeyedState + SETUP;
            };
            _AnimationState.prototype.setAttachment = function (skeleton, slot, attachmentName, attachments) {
                slot.setAttachment(!attachmentName ? null : skeleton.getAttachment(slot.data.index, attachmentName));
                if (attachments)
                    slot.attachmentState = this.unkeyedState + CURRENT;
            };
            _AnimationState.prototype.applyRotateTimeline = function (timeline, skeleton, time, alpha, blend, timelinesRotation, i, firstFrame) {
                if (firstFrame)
                    timelinesRotation[i] = 0;
                if (alpha == 1) {
                    timeline.apply(skeleton, 0, time, null, 1, blend, 0);
                    return;
                }
                var bone = skeleton.bones[timeline.boneIndex];
                if (!bone.active)
                    return;
                var frames = timeline.frames;
                var r1 = 0, r2 = 0;
                if (time < frames[0]) {
                    switch (blend) {
                        case 0:
                            bone.rotation = bone.data.rotation;
                        default:
                            return;
                        case 1:
                            r1 = bone.rotation;
                            r2 = bone.data.rotation;
                    }
                }
                else {
                    r1 = blend == 0 ? bone.data.rotation : bone.rotation;
                    r2 = bone.data.rotation + timeline.getCurveValue(time);
                }
                var total = 0, diff = r2 - r1;
                diff -= Math.ceil(diff / 360 - 0.5) * 360;
                if (diff == 0) {
                    total = timelinesRotation[i];
                }
                else {
                    var lastTotal = 0, lastDiff = 0;
                    if (firstFrame) {
                        lastTotal = 0;
                        lastDiff = diff;
                    }
                    else {
                        lastTotal = timelinesRotation[i];
                        lastDiff = timelinesRotation[i + 1];
                    }
                    var loops = lastTotal - lastTotal % 360;
                    total = diff + loops;
                    var current = diff >= 0, dir = lastTotal >= 0;
                    if (Math.abs(lastDiff) <= 90 && MathUtils.signum(lastDiff) != MathUtils.signum(diff)) {
                        if (Math.abs(lastTotal - loops) > 180) {
                            total += 360 * MathUtils.signum(lastTotal);
                            dir = current;
                        }
                        else if (loops != 0)
                            total -= 360 * MathUtils.signum(lastTotal);
                        else
                            dir = current;
                    }
                    if (dir != current)
                        total += 360 * MathUtils.signum(lastTotal);
                    timelinesRotation[i] = total;
                }
                timelinesRotation[i + 1] = diff;
                bone.rotation = r1 + total * alpha;
            };
            _AnimationState.prototype.queueEvents = function (entry, animationTime) {
                var animationStart = entry.animationStart, animationEnd = entry.animationEnd;
                var duration = animationEnd - animationStart;
                var trackLastWrapped = entry.trackLast % duration;
                var events = this.events;
                var i = 0, n = events.length;
                for (; i < n; i++) {
                    var event_1 = events[i];
                    if (event_1.time < trackLastWrapped)
                        break;
                    if (event_1.time > animationEnd)
                        continue;
                    this.queue.event(entry, event_1);
                }
                var complete = false;
                if (entry.loop) {
                    if (duration == 0)
                        complete = true;
                    else {
                        var cycles = Math.floor(entry.trackTime / duration);
                        complete = cycles > 0 && cycles > Math.floor(entry.trackLast / duration);
                    }
                }
                else
                    complete = animationTime >= animationEnd && entry.animationLast < animationEnd;
                if (complete)
                    this.queue.complete(entry);
                for (; i < n; i++) {
                    var event_2 = events[i];
                    if (event_2.time < animationStart)
                        continue;
                    this.queue.event(entry, event_2);
                }
            };
            _AnimationState.prototype.clearTracks = function () {
                var oldDrainDisabled = this.queue.drainDisabled;
                this.queue.drainDisabled = true;
                for (var i = 0, n = this.tracks.length; i < n; i++)
                    this.clearTrack(i);
                this.tracks.length = 0;
                this.queue.drainDisabled = oldDrainDisabled;
                this.queue.drain();
            };
            _AnimationState.prototype.clearTrack = function (trackIndex) {
                if (trackIndex >= this.tracks.length)
                    return;
                var current = this.tracks[trackIndex];
                if (!current)
                    return;
                this.queue.end(current);
                this.clearNext(current);
                var entry = current;
                while (true) {
                    var from = entry.mixingFrom;
                    if (!from)
                        break;
                    this.queue.end(from);
                    entry.mixingFrom = null;
                    entry.mixingTo = null;
                    entry = from;
                }
                this.tracks[current.trackIndex] = null;
                this.queue.drain();
            };
            _AnimationState.prototype.setCurrent = function (index, current, interrupt) {
                var from = this.expandToIndex(index);
                this.tracks[index] = current;
                current.previous = null;
                if (from) {
                    if (interrupt)
                        this.queue.interrupt(from);
                    current.mixingFrom = from;
                    from.mixingTo = current;
                    current.mixTime = 0;
                    if (from.mixingFrom && from.mixDuration > 0)
                        current.interruptAlpha *= Math.min(1, from.mixTime / from.mixDuration);
                    from.timelinesRotation.length = 0;
                }
                this.queue.start(current);
            };
            _AnimationState.prototype.setAnimation = function (trackIndex, animationName, loop) {
                if (loop === void 0) { loop = false; }
                var animation = this.data.skeletonData.findAnimation(animationName);
                if (!animation)
                    throw new Error("Animation not found: " + animationName);
                return this.setAnimationWith(trackIndex, animation, loop);
            };
            _AnimationState.prototype.setAnimationWith = function (trackIndex, animation, loop) {
                if (loop === void 0) { loop = false; }
                if (!animation)
                    throw new Error("animation cannot be null.");
                var interrupt = true;
                var current = this.expandToIndex(trackIndex);
                if (current) {
                    if (current.nextTrackLast == -1) {
                        this.tracks[trackIndex] = current.mixingFrom;
                        this.queue.interrupt(current);
                        this.queue.end(current);
                        this.clearNext(current);
                        current = current.mixingFrom;
                        interrupt = false;
                    }
                    else
                        this.clearNext(current);
                }
                var entry = this.trackEntry(trackIndex, animation, loop, current);
                this.setCurrent(trackIndex, entry, interrupt);
                this.queue.drain();
                return entry;
            };
            _AnimationState.prototype.addAnimation = function (trackIndex, animationName, loop, delay) {
                if (loop === void 0) { loop = false; }
                if (delay === void 0) { delay = 0; }
                var animation = this.data.skeletonData.findAnimation(animationName);
                if (!animation)
                    throw new Error("Animation not found: " + animationName);
                return this.addAnimationWith(trackIndex, animation, loop, delay);
            };
            _AnimationState.prototype.addAnimationWith = function (trackIndex, animation, loop, delay) {
                if (loop === void 0) { loop = false; }
                if (delay === void 0) { delay = 0; }
                if (!animation)
                    throw new Error("animation cannot be null.");
                var last = this.expandToIndex(trackIndex);
                if (last) {
                    while (last.next)
                        last = last.next;
                }
                var entry = this.trackEntry(trackIndex, animation, loop, last);
                if (!last) {
                    this.setCurrent(trackIndex, entry, true);
                    this.queue.drain();
                    if (delay < 0)
                        delay = 0;
                }
                else {
                    last.next = entry;
                    entry.previous = last;
                    if (delay <= 0)
                        delay = Math.max(delay + last.getTrackComplete() - entry.mixDuration, 0);
                }
                entry.delay = delay;
                return entry;
            };
            _AnimationState.prototype.setEmptyAnimation = function (trackIndex, mixDuration) {
                if (mixDuration === void 0) { mixDuration = 0; }
                var entry = this.setAnimationWith(trackIndex, _k.emptyAnimation(), false);
                entry.mixDuration = mixDuration;
                entry.trackEnd = mixDuration;
                return entry;
            };
            _AnimationState.prototype.addEmptyAnimation = function (trackIndex, mixDuration, delay) {
                if (mixDuration === void 0) { mixDuration = 0; }
                if (delay === void 0) { delay = 0; }
                var entry = this.addAnimationWith(trackIndex, _k.emptyAnimation(), false, delay);
                if (delay <= 0)
                    entry.delay = Math.max(entry.delay + entry.mixDuration - mixDuration, 0);
                entry.mixDuration = mixDuration;
                entry.trackEnd = mixDuration;
                return entry;
            };
            _AnimationState.prototype.setEmptyAnimations = function (mixDuration) {
                if (mixDuration === void 0) { mixDuration = 0; }
                var oldDrainDisabled = this.queue.drainDisabled;
                this.queue.drainDisabled = true;
                for (var i = 0, n = this.tracks.length; i < n; i++) {
                    var current = this.tracks[i];
                    if (current)
                        this.setEmptyAnimation(current.trackIndex, mixDuration);
                }
                this.queue.drainDisabled = oldDrainDisabled;
                this.queue.drain();
            };
            _AnimationState.prototype.expandToIndex = function (index) {
                if (index < this.tracks.length)
                    return this.tracks[index];
                Utils.ensureArrayCapacity(this.tracks, index + 1, null);
                this.tracks.length = index + 1;
                return null;
            };
            _AnimationState.prototype.trackEntry = function (trackIndex, animation, loop, last) {
                var entry = this.trackEntryPool.obtain();
                entry.reset();
                entry.trackIndex = trackIndex;
                entry.animation = animation;
                entry.loop = loop;
                entry.holdPrevious = false;
                entry.reverse = false;
                entry.shortestRotation = false;
                entry.eventThreshold = 0;
                entry.alphaAttachmentThreshold = 0;
                entry.mixAttachmentThreshold = 0;
                entry.mixDrawOrderThreshold = 0;
                entry.animationStart = 0;
                entry.animationEnd = animation.duration;
                entry.animationLast = -1;
                entry.nextAnimationLast = -1;
                entry.delay = 0;
                entry.trackTime = 0;
                entry.trackLast = -1;
                entry.nextTrackLast = -1;
                entry.trackEnd = Number.MAX_VALUE;
                entry.timeScale = 1;
                entry.alpha = 1;
                entry.mixTime = 0;
                entry.mixDuration = !last ? 0 : this.data.getMix(last.animation, animation);
                entry.interruptAlpha = 1;
                entry.totalAlpha = 0;
                entry.mixBlend = 2;
                return entry;
            };
            _AnimationState.prototype.clearNext = function (entry) {
                var next = entry.next;
                while (next) {
                    this.queue.dispose(next);
                    next = next.next;
                }
                entry.next = null;
            };
            _AnimationState.prototype._animationsChanged = function () {
                this.animationsChanged = false;
                this.propertyIDs.clear();
                var tracks = this.tracks;
                for (var i = 0, n = tracks.length; i < n; i++) {
                    var entry = tracks[i];
                    if (!entry)
                        continue;
                    while (entry.mixingFrom)
                        entry = entry.mixingFrom;
                    do {
                        if (!entry.mixingTo || entry.mixBlend != 3)
                            this.computeHold(entry);
                        entry = entry.mixingTo;
                    } while (entry);
                }
            };
            _AnimationState.prototype.computeHold = function (entry) {
                var to = entry.mixingTo;
                var timelines = entry.animation.timelines;
                var timelinesCount = entry.animation.timelines.length;
                var timelineMode = entry.timelineMode;
                timelineMode.length = timelinesCount;
                var timelineHoldMix = entry.timelineHoldMix;
                timelineHoldMix.length = 0;
                var propertyIDs = this.propertyIDs;
                if (to && to.holdPrevious) {
                    for (var i = 0; i < timelinesCount; i++)
                        timelineMode[i] = propertyIDs.addAll(timelines[i].getPropertyIds()) ? HOLD_FIRST : HOLD_SUBSEQUENT;
                    return;
                }
                outer: for (var i = 0; i < timelinesCount; i++) {
                    var timeline = timelines[i];
                    var ids = timeline.getPropertyIds();
                    if (!propertyIDs.addAll(ids))
                        timelineMode[i] = SUBSEQUENT;
                    else if (!to || timeline instanceof AttachmentTimeline || timeline instanceof DrawOrderTimeline || timeline instanceof EventTimeline || !to.animation.hasTimeline(ids)) {
                        timelineMode[i] = FIRST;
                    }
                    else {
                        for (var next = to.mixingTo; next; next = next.mixingTo) {
                            if (next.animation.hasTimeline(ids))
                                continue;
                            if (entry.mixDuration > 0) {
                                timelineMode[i] = HOLD_MIX;
                                timelineHoldMix[i] = next;
                                continue outer;
                            }
                            break;
                        }
                        timelineMode[i] = HOLD_FIRST;
                    }
                }
            };
            _AnimationState.prototype.getCurrent = function (trackIndex) {
                if (trackIndex >= this.tracks.length)
                    return null;
                return this.tracks[trackIndex];
            };
            _AnimationState.prototype.addListener = function (listener) {
                if (!listener)
                    throw new Error("listener cannot be null.");
                this.listeners.push(listener);
            };
            _AnimationState.prototype.removeListener = function (listener) {
                var index = this.listeners.indexOf(listener);
                if (index >= 0)
                    this.listeners.splice(index, 1);
            };
            _AnimationState.prototype.clearListeners = function () {
                this.listeners.length = 0;
            };
            _AnimationState.prototype.clearListenerNotifications = function () {
                this.queue.clear();
            };
            return _AnimationState;
        }()),
        _k._emptyAnimation = new Animation("<empty>", [], 0),
        _k);
    var TrackEntry = (function () {
        function class_35() {
            this.animation = null;
            this.previous = null;
            this.next = null;
            this.mixingFrom = null;
            this.mixingTo = null;
            this.listener = null;
            this.trackIndex = 0;
            this.loop = false;
            this.holdPrevious = false;
            this.reverse = false;
            this.shortestRotation = false;
            this.eventThreshold = 0;
            this.mixAttachmentThreshold = 0;
            this.alphaAttachmentThreshold = 0;
            this.mixDrawOrderThreshold = 0;
            this.animationStart = 0;
            this.animationEnd = 0;
            this.animationLast = 0;
            this.nextAnimationLast = 0;
            this.delay = 0;
            this.trackTime = 0;
            this.trackLast = 0;
            this.nextTrackLast = 0;
            this.trackEnd = 0;
            this.timeScale = 0;
            this.alpha = 0;
            this.mixTime = 0;
            this._mixDuration = 0;
            this.interruptAlpha = 0;
            this.totalAlpha = 0;
            this.mixBlend = 2;
            this.timelineMode = new Array();
            this.timelineHoldMix = new Array();
            this.timelinesRotation = new Array();
        }
        Object.defineProperty(class_35.prototype, "mixDuration", {
            get: function () {
                return this._mixDuration;
            },
            set: function (mixDuration) {
                this._mixDuration = mixDuration;
            },
            enumerable: false,
            configurable: true
        });
        class_35.prototype.setMixDurationWithDelay = function (mixDuration, delay) {
            this._mixDuration = mixDuration;
            if (delay <= 0) {
                if (this.previous != null)
                    delay = Math.max(delay + this.previous.getTrackComplete() - mixDuration, 0);
                else
                    delay = 0;
            }
            this.delay = delay;
        };
        class_35.prototype.reset = function () {
            this.next = null;
            this.previous = null;
            this.mixingFrom = null;
            this.mixingTo = null;
            this.animation = null;
            this.listener = null;
            this.timelineMode.length = 0;
            this.timelineHoldMix.length = 0;
            this.timelinesRotation.length = 0;
        };
        class_35.prototype.getAnimationTime = function () {
            if (this.loop) {
                var duration = this.animationEnd - this.animationStart;
                if (duration == 0)
                    return this.animationStart;
                return this.trackTime % duration + this.animationStart;
            }
            return Math.min(this.trackTime + this.animationStart, this.animationEnd);
        };
        class_35.prototype.setAnimationLast = function (animationLast) {
            this.animationLast = animationLast;
            this.nextAnimationLast = animationLast;
        };
        class_35.prototype.isComplete = function () {
            return this.trackTime >= this.animationEnd - this.animationStart;
        };
        class_35.prototype.resetRotationDirections = function () {
            this.timelinesRotation.length = 0;
        };
        class_35.prototype.getTrackComplete = function () {
            var duration = this.animationEnd - this.animationStart;
            if (duration != 0) {
                if (this.loop)
                    return duration * (1 + (this.trackTime / duration | 0));
                if (this.trackTime < duration)
                    return duration;
            }
            return this.trackTime;
        };
        class_35.prototype.wasApplied = function () {
            return this.nextTrackLast != -1;
        };
        class_35.prototype.isNextReady = function () {
            return this.next != null && this.nextTrackLast - this.next.delay >= 0;
        };
        return class_35;
    }());
    var EventQueue = (function () {
        function class_36(animState) {
            this.objects = [];
            this.drainDisabled = false;
            this.animState = animState;
        }
        class_36.prototype.start = function (entry) {
            this.objects.push(0);
            this.objects.push(entry);
            this.animState.animationsChanged = true;
        };
        class_36.prototype.interrupt = function (entry) {
            this.objects.push(1);
            this.objects.push(entry);
        };
        class_36.prototype.end = function (entry) {
            this.objects.push(2);
            this.objects.push(entry);
            this.animState.animationsChanged = true;
        };
        class_36.prototype.dispose = function (entry) {
            this.objects.push(3);
            this.objects.push(entry);
        };
        class_36.prototype.complete = function (entry) {
            this.objects.push(4);
            this.objects.push(entry);
        };
        class_36.prototype.event = function (entry, event) {
            this.objects.push(5);
            this.objects.push(entry);
            this.objects.push(event);
        };
        class_36.prototype.drain = function () {
            if (this.drainDisabled)
                return;
            this.drainDisabled = true;
            var objects = this.objects;
            for (var i = 0; i < objects.length; i += 2) {
                var type = objects[i];
                var entry = objects[i + 1];
                var listeners = this.animState.listeners.slice();
                switch (type) {
                    case 0:
                        if (entry.listener && entry.listener.start)
                            entry.listener.start(entry);
                        for (var ii = 0; ii < listeners.length; ii++) {
                            var listener = listeners[ii];
                            if (listener.start)
                                listener.start(entry);
                        }
                        break;
                    case 1:
                        if (entry.listener && entry.listener.interrupt)
                            entry.listener.interrupt(entry);
                        for (var ii = 0; ii < listeners.length; ii++) {
                            var listener = listeners[ii];
                            if (listener.interrupt)
                                listener.interrupt(entry);
                        }
                        break;
                    case 2:
                        if (entry.listener && entry.listener.end)
                            entry.listener.end(entry);
                        for (var ii = 0; ii < listeners.length; ii++) {
                            var listener = listeners[ii];
                            if (listener.end)
                                listener.end(entry);
                        }
                    case 3:
                        if (entry.listener && entry.listener.dispose)
                            entry.listener.dispose(entry);
                        for (var ii = 0; ii < listeners.length; ii++) {
                            var listener = listeners[ii];
                            if (listener.dispose)
                                listener.dispose(entry);
                        }
                        this.animState.trackEntryPool.free(entry);
                        break;
                    case 4:
                        if (entry.listener && entry.listener.complete)
                            entry.listener.complete(entry);
                        for (var ii = 0; ii < listeners.length; ii++) {
                            var listener = listeners[ii];
                            if (listener.complete)
                                listener.complete(entry);
                        }
                        break;
                    case 5:
                        var event_3 = objects[i++ + 2];
                        if (entry.listener && entry.listener.event)
                            entry.listener.event(entry, event_3);
                        for (var ii = 0; ii < listeners.length; ii++) {
                            var listener = listeners[ii];
                            if (listener.event)
                                listener.event(entry, event_3);
                        }
                        break;
                }
            }
            this.clear();
            this.drainDisabled = false;
        };
        class_36.prototype.clear = function () {
            this.objects.length = 0;
        };
        return class_36;
    }());
    var EventType = (function (EventType2) {
        EventType2[EventType2["start"] = 0] = "start";
        EventType2[EventType2["interrupt"] = 1] = "interrupt";
        EventType2[EventType2["end"] = 2] = "end";
        EventType2[EventType2["dispose"] = 3] = "dispose";
        EventType2[EventType2["complete"] = 4] = "complete";
        EventType2[EventType2["event"] = 5] = "event";
        return EventType2;
    })(EventType || {});
    var AnimationStateAdapter = (function () {
        function AnimationStateAdapter() {
        }
        AnimationStateAdapter.prototype.start = function (entry) {
        };
        AnimationStateAdapter.prototype.interrupt = function (entry) {
        };
        AnimationStateAdapter.prototype.end = function (entry) {
        };
        AnimationStateAdapter.prototype.dispose = function (entry) {
        };
        AnimationStateAdapter.prototype.complete = function (entry) {
        };
        AnimationStateAdapter.prototype.event = function (entry, event) {
        };
        return AnimationStateAdapter;
    }());
    var SUBSEQUENT = 0;
    var FIRST = 1;
    var HOLD_SUBSEQUENT = 2;
    var HOLD_FIRST = 3;
    var HOLD_MIX = 4;
    var SETUP = 1;
    var CURRENT = 2;
    var AnimationStateData = (function () {
        function class_37(skeletonData) {
            this.animationToMixTime = {};
            this.defaultMix = 0;
            if (!skeletonData)
                throw new Error("skeletonData cannot be null.");
            this.skeletonData = skeletonData;
        }
        class_37.prototype.setMix = function (fromName, toName, duration) {
            var from = this.skeletonData.findAnimation(fromName);
            if (!from)
                throw new Error("Animation not found: " + fromName);
            var to = this.skeletonData.findAnimation(toName);
            if (!to)
                throw new Error("Animation not found: " + toName);
            this.setMixWith(from, to, duration);
        };
        class_37.prototype.setMixWith = function (from, to, duration) {
            if (!from)
                throw new Error("from cannot be null.");
            if (!to)
                throw new Error("to cannot be null.");
            var key = from.name + "." + to.name;
            this.animationToMixTime[key] = duration;
        };
        class_37.prototype.getMix = function (from, to) {
            var key = from.name + "." + to.name;
            var value = this.animationToMixTime[key];
            return value === void 0 ? this.defaultMix : value;
        };
        return class_37;
    }());
    var BoundingBoxAttachment = (function (_super) {
        __extends(_BoundingBoxAttachment, _super);
        function _BoundingBoxAttachment(name) {
            var _this = _super.call(this, name) || this;
            _this.color = new Color(1, 1, 1, 1);
            return _this;
        }
        _BoundingBoxAttachment.prototype.copy = function () {
            var copy = new _BoundingBoxAttachment(this.name);
            this.copyTo(copy);
            copy.color.setFromColor(this.color);
            return copy;
        };
        return _BoundingBoxAttachment;
    }(VertexAttachment));
    var ClippingAttachment = (function (_super) {
        __extends(_ClippingAttachment, _super);
        function _ClippingAttachment(name) {
            var _this = _super.call(this, name) || this;
            _this.endSlot = null;
            _this.color = new Color(0.2275, 0.2275, 0.8078, 1);
            return _this;
        }
        _ClippingAttachment.prototype.copy = function () {
            var copy = new _ClippingAttachment(this.name);
            this.copyTo(copy);
            copy.endSlot = this.endSlot;
            copy.color.setFromColor(this.color);
            return copy;
        };
        return _ClippingAttachment;
    }(VertexAttachment));
    var Texture = (function () {
        function class_38(image) {
            this._image = image;
        }
        class_38.prototype.getImage = function () {
            return this._image;
        };
        return class_38;
    }());
    var TextureFilter = (function (TextureFilter2) {
        TextureFilter2[TextureFilter2["Nearest"] = 9728] = "Nearest";
        TextureFilter2[TextureFilter2["Linear"] = 9729] = "Linear";
        TextureFilter2[TextureFilter2["MipMap"] = 9987] = "MipMap";
        TextureFilter2[TextureFilter2["MipMapNearestNearest"] = 9984] = "MipMapNearestNearest";
        TextureFilter2[TextureFilter2["MipMapLinearNearest"] = 9985] = "MipMapLinearNearest";
        TextureFilter2[TextureFilter2["MipMapNearestLinear"] = 9986] = "MipMapNearestLinear";
        TextureFilter2[TextureFilter2["MipMapLinearLinear"] = 9987] = "MipMapLinearLinear";
        return TextureFilter2;
    })(TextureFilter || {});
    var TextureWrap = (function (TextureWrap2) {
        TextureWrap2[TextureWrap2["MirroredRepeat"] = 33648] = "MirroredRepeat";
        TextureWrap2[TextureWrap2["ClampToEdge"] = 33071] = "ClampToEdge";
        TextureWrap2[TextureWrap2["Repeat"] = 10497] = "Repeat";
        return TextureWrap2;
    })(TextureWrap || {});
    var TextureRegion = (function () {
        function class_39() {
            this.u = 0;
            this.v = 0;
            this.u2 = 0;
            this.v2 = 0;
            this.width = 0;
            this.height = 0;
            this.degrees = 0;
            this.offsetX = 0;
            this.offsetY = 0;
            this.originalWidth = 0;
            this.originalHeight = 0;
        }
        return class_39;
    }());
    var FakeTexture = (function (_super) {
        __extends(FakeTexture, _super);
        function FakeTexture() {
            return _super !== null && _super.apply(this, arguments) || this;
        }
        FakeTexture.prototype.setFilters = function (minFilter, magFilter) {
        };
        FakeTexture.prototype.setWraps = function (uWrap, vWrap) {
        };
        FakeTexture.prototype.dispose = function () {
        };
        return FakeTexture;
    }(Texture));
    var TextureAtlas = (function () {
        function class_40(atlasText) {
            this.pages = new Array();
            this.regions = new Array();
            var reader = new TextureAtlasReader(atlasText);
            var entry = new Array(4);
            var pageFields = {};
            pageFields["size"] = function (page2) {
                page2.width = parseInt(entry[1]);
                page2.height = parseInt(entry[2]);
            };
            pageFields["format"] = function () {
            };
            pageFields["filter"] = function (page2) {
                page2.minFilter = Utils.enumValue(TextureFilter, entry[1]);
                page2.magFilter = Utils.enumValue(TextureFilter, entry[2]);
            };
            pageFields["repeat"] = function (page2) {
                if (entry[1].indexOf("x") != -1)
                    page2.uWrap = 10497;
                if (entry[1].indexOf("y") != -1)
                    page2.vWrap = 10497;
            };
            pageFields["pma"] = function (page2) {
                page2.pma = entry[1] == "true";
            };
            var regionFields = {};
            regionFields["xy"] = function (region) {
                region.x = parseInt(entry[1]);
                region.y = parseInt(entry[2]);
            };
            regionFields["size"] = function (region) {
                region.width = parseInt(entry[1]);
                region.height = parseInt(entry[2]);
            };
            regionFields["bounds"] = function (region) {
                region.x = parseInt(entry[1]);
                region.y = parseInt(entry[2]);
                region.width = parseInt(entry[3]);
                region.height = parseInt(entry[4]);
            };
            regionFields["offset"] = function (region) {
                region.offsetX = parseInt(entry[1]);
                region.offsetY = parseInt(entry[2]);
            };
            regionFields["orig"] = function (region) {
                region.originalWidth = parseInt(entry[1]);
                region.originalHeight = parseInt(entry[2]);
            };
            regionFields["offsets"] = function (region) {
                region.offsetX = parseInt(entry[1]);
                region.offsetY = parseInt(entry[2]);
                region.originalWidth = parseInt(entry[3]);
                region.originalHeight = parseInt(entry[4]);
            };
            regionFields["rotate"] = function (region) {
                var value = entry[1];
                if (value == "true")
                    region.degrees = 90;
                else if (value != "false")
                    region.degrees = parseInt(value);
            };
            regionFields["index"] = function (region) {
                region.index = parseInt(entry[1]);
            };
            var line = reader.readLine();
            while (line && line.trim().length == 0)
                line = reader.readLine();
            while (true) {
                if (!line || line.trim().length == 0)
                    break;
                if (reader.readEntry(entry, line) == 0)
                    break;
                line = reader.readLine();
            }
            var page = null;
            var names = null;
            var values = null;
            while (true) {
                if (line === null)
                    break;
                if (line.trim().length == 0) {
                    page = null;
                    line = reader.readLine();
                }
                else if (!page) {
                    page = new TextureAtlasPage(line.trim());
                    while (true) {
                        if (reader.readEntry(entry, line = reader.readLine()) == 0)
                            break;
                        var field = pageFields[entry[0]];
                        if (field)
                            field(page);
                    }
                    this.pages.push(page);
                }
                else {
                    var region = new TextureAtlasRegion(page, line);
                    while (true) {
                        var count = reader.readEntry(entry, line = reader.readLine());
                        if (count == 0)
                            break;
                        var field = regionFields[entry[0]];
                        if (field)
                            field(region);
                        else {
                            if (!names)
                                names = [];
                            if (!values)
                                values = [];
                            names.push(entry[0]);
                            var entryValues = [];
                            for (var i = 0; i < count; i++)
                                entryValues.push(parseInt(entry[i + 1]));
                            values.push(entryValues);
                        }
                    }
                    if (region.originalWidth == 0 && region.originalHeight == 0) {
                        region.originalWidth = region.width;
                        region.originalHeight = region.height;
                    }
                    if (names && names.length > 0 && values && values.length > 0) {
                        region.names = names;
                        region.values = values;
                        names = null;
                        values = null;
                    }
                    region.u = region.x / page.width;
                    region.v = region.y / page.height;
                    if (region.degrees == 90) {
                        region.u2 = (region.x + region.height) / page.width;
                        region.v2 = (region.y + region.width) / page.height;
                    }
                    else {
                        region.u2 = (region.x + region.width) / page.width;
                        region.v2 = (region.y + region.height) / page.height;
                    }
                    this.regions.push(region);
                }
            }
        }
        class_40.prototype.findRegion = function (name) {
            for (var i = 0; i < this.regions.length; i++) {
                if (this.regions[i].name == name) {
                    return this.regions[i];
                }
            }
            return null;
        };
        class_40.prototype.setTextures = function (assetManager, pathPrefix) {
            var e_4, _q;
            if (pathPrefix === void 0) { pathPrefix = ""; }
            try {
                for (var _r = __values(this.pages), _s = _r.next(); !_s.done; _s = _r.next()) {
                    var page = _s.value;
                    page.setTexture(assetManager.get(pathPrefix + page.name));
                }
            }
            catch (e_4_1) { e_4 = { error: e_4_1 }; }
            finally {
                try {
                    if (_s && !_s.done && (_q = _r.return)) _q.call(_r);
                }
                finally { if (e_4) throw e_4.error; }
            }
        };
        class_40.prototype.dispose = function () {
            var _q;
            for (var i = 0; i < this.pages.length; i++) {
                (_q = this.pages[i].texture) === null || _q === void 0 ? void 0 : _q.dispose();
            }
        };
        return class_40;
    }());
    var TextureAtlasReader = (function () {
        function class_41(text) {
            this.index = 0;
            this.lines = text.split(/\r\n|\r|\n/);
        }
        class_41.prototype.readLine = function () {
            if (this.index >= this.lines.length)
                return null;
            return this.lines[this.index++];
        };
        class_41.prototype.readEntry = function (entry, line) {
            if (!line)
                return 0;
            line = line.trim();
            if (line.length == 0)
                return 0;
            var colon = line.indexOf(":");
            if (colon == -1)
                return 0;
            entry[0] = line.substr(0, colon).trim();
            for (var i = 1, lastMatch = colon + 1;; i++) {
                var comma = line.indexOf(",", lastMatch);
                if (comma == -1) {
                    entry[i] = line.substr(lastMatch).trim();
                    return i;
                }
                entry[i] = line.substr(lastMatch, comma - lastMatch).trim();
                lastMatch = comma + 1;
                if (i == 4)
                    return 4;
            }
        };
        return class_41;
    }());
    var TextureAtlasPage = (function () {
        function class_42(name) {
            this.minFilter = 9728;
            this.magFilter = 9728;
            this.uWrap = 33071;
            this.vWrap = 33071;
            this.texture = null;
            this.width = 0;
            this.height = 0;
            this.pma = false;
            this.regions = new Array();
            this.name = name;
        }
        class_42.prototype.setTexture = function (texture) {
            var e_5, _q;
            this.texture = texture;
            texture.setFilters(this.minFilter, this.magFilter);
            texture.setWraps(this.uWrap, this.vWrap);
            try {
                for (var _r = __values(this.regions), _s = _r.next(); !_s.done; _s = _r.next()) {
                    var region = _s.value;
                    region.texture = texture;
                }
            }
            catch (e_5_1) { e_5 = { error: e_5_1 }; }
            finally {
                try {
                    if (_s && !_s.done && (_q = _r.return)) _q.call(_r);
                }
                finally { if (e_5) throw e_5.error; }
            }
        };
        return class_42;
    }());
    var TextureAtlasRegion = (function (_super) {
        __extends(class_43, _super);
        function class_43(page, name) {
            var _this = _super.call(this) || this;
            _this.x = 0;
            _this.y = 0;
            _this.offsetX = 0;
            _this.offsetY = 0;
            _this.originalWidth = 0;
            _this.originalHeight = 0;
            _this.index = 0;
            _this.degrees = 0;
            _this.names = null;
            _this.values = null;
            _this.page = page;
            _this.name = name;
            page.regions.push(_this);
            return _this;
        }
        return class_43;
    }(TextureRegion));
    var MeshAttachment = (function (_super) {
        __extends(_MeshAttachment, _super);
        function _MeshAttachment(name, path) {
            var _this = _super.call(this, name) || this;
            _this.region = null;
            _this.regionUVs = [];
            _this.uvs = [];
            _this.triangles = [];
            _this.color = new Color(1, 1, 1, 1);
            _this.width = 0;
            _this.height = 0;
            _this.hullLength = 0;
            _this.edges = [];
            _this.parentMesh = null;
            _this.sequence = null;
            _this.tempColor = new Color(0, 0, 0, 0);
            _this.path = path;
            return _this;
        }
        _MeshAttachment.prototype.updateRegion = function () {
            if (!this.region)
                throw new Error("Region not set.");
            var regionUVs = this.regionUVs;
            if (!this.uvs || this.uvs.length != regionUVs.length)
                this.uvs = Utils.newFloatArray(regionUVs.length);
            var uvs = this.uvs;
            var n = this.uvs.length;
            var u = this.region.u, v = this.region.v, width = 0, height = 0;
            if (this.region instanceof TextureAtlasRegion) {
                var region = this.region, page = region.page;
                var textureWidth = page.width, textureHeight = page.height;
                switch (region.degrees) {
                    case 90:
                        u -= (region.originalHeight - region.offsetY - region.height) / textureWidth;
                        v -= (region.originalWidth - region.offsetX - region.width) / textureHeight;
                        width = region.originalHeight / textureWidth;
                        height = region.originalWidth / textureHeight;
                        for (var i = 0; i < n; i += 2) {
                            uvs[i] = u + regionUVs[i + 1] * width;
                            uvs[i + 1] = v + (1 - regionUVs[i]) * height;
                        }
                        return;
                    case 180:
                        u -= (region.originalWidth - region.offsetX - region.width) / textureWidth;
                        v -= region.offsetY / textureHeight;
                        width = region.originalWidth / textureWidth;
                        height = region.originalHeight / textureHeight;
                        for (var i = 0; i < n; i += 2) {
                            uvs[i] = u + (1 - regionUVs[i]) * width;
                            uvs[i + 1] = v + (1 - regionUVs[i + 1]) * height;
                        }
                        return;
                    case 270:
                        u -= region.offsetY / textureWidth;
                        v -= region.offsetX / textureHeight;
                        width = region.originalHeight / textureWidth;
                        height = region.originalWidth / textureHeight;
                        for (var i = 0; i < n; i += 2) {
                            uvs[i] = u + (1 - regionUVs[i + 1]) * width;
                            uvs[i + 1] = v + regionUVs[i] * height;
                        }
                        return;
                }
                u -= region.offsetX / textureWidth;
                v -= (region.originalHeight - region.offsetY - region.height) / textureHeight;
                width = region.originalWidth / textureWidth;
                height = region.originalHeight / textureHeight;
            }
            else if (!this.region) {
                u = v = 0;
                width = height = 1;
            }
            else {
                width = this.region.u2 - u;
                height = this.region.v2 - v;
            }
            for (var i = 0; i < n; i += 2) {
                uvs[i] = u + regionUVs[i] * width;
                uvs[i + 1] = v + regionUVs[i + 1] * height;
            }
        };
        _MeshAttachment.prototype.getParentMesh = function () {
            return this.parentMesh;
        };
        _MeshAttachment.prototype.setParentMesh = function (parentMesh) {
            this.parentMesh = parentMesh;
            if (parentMesh) {
                this.bones = parentMesh.bones;
                this.vertices = parentMesh.vertices;
                this.worldVerticesLength = parentMesh.worldVerticesLength;
                this.regionUVs = parentMesh.regionUVs;
                this.triangles = parentMesh.triangles;
                this.hullLength = parentMesh.hullLength;
                this.worldVerticesLength = parentMesh.worldVerticesLength;
            }
        };
        _MeshAttachment.prototype.copy = function () {
            if (this.parentMesh)
                return this.newLinkedMesh();
            var copy = new _MeshAttachment(this.name, this.path);
            copy.region = this.region;
            copy.color.setFromColor(this.color);
            this.copyTo(copy);
            copy.regionUVs = new Array(this.regionUVs.length);
            Utils.arrayCopy(this.regionUVs, 0, copy.regionUVs, 0, this.regionUVs.length);
            copy.uvs = this.uvs instanceof Float32Array ? Utils.newFloatArray(this.uvs.length) : new Array(this.uvs.length);
            Utils.arrayCopy(this.uvs, 0, copy.uvs, 0, this.uvs.length);
            copy.triangles = new Array(this.triangles.length);
            Utils.arrayCopy(this.triangles, 0, copy.triangles, 0, this.triangles.length);
            copy.hullLength = this.hullLength;
            copy.sequence = this.sequence != null ? this.sequence.copy() : null;
            if (this.edges) {
                copy.edges = new Array(this.edges.length);
                Utils.arrayCopy(this.edges, 0, copy.edges, 0, this.edges.length);
            }
            copy.width = this.width;
            copy.height = this.height;
            return copy;
        };
        _MeshAttachment.prototype.computeWorldVertices = function (slot, start, count, worldVertices, offset, stride) {
            if (this.sequence != null)
                this.sequence.apply(slot, this);
            _super.prototype.computeWorldVertices.call(this, slot, start, count, worldVertices, offset, stride);
        };
        _MeshAttachment.prototype.newLinkedMesh = function () {
            var copy = new _MeshAttachment(this.name, this.path);
            copy.region = this.region;
            copy.color.setFromColor(this.color);
            copy.timelineAttachment = this.timelineAttachment;
            copy.setParentMesh(this.parentMesh ? this.parentMesh : this);
            if (copy.region != null)
                copy.updateRegion();
            return copy;
        };
        return _MeshAttachment;
    }(VertexAttachment));
    var PathAttachment = (function (_super) {
        __extends(_PathAttachment, _super);
        function _PathAttachment(name) {
            var _this = _super.call(this, name) || this;
            _this.lengths = [];
            _this.closed = false;
            _this.constantSpeed = false;
            _this.color = new Color(1, 1, 1, 1);
            return _this;
        }
        _PathAttachment.prototype.copy = function () {
            var copy = new _PathAttachment(this.name);
            this.copyTo(copy);
            copy.lengths = new Array(this.lengths.length);
            Utils.arrayCopy(this.lengths, 0, copy.lengths, 0, this.lengths.length);
            copy.closed = closed;
            copy.constantSpeed = this.constantSpeed;
            copy.color.setFromColor(this.color);
            return copy;
        };
        return _PathAttachment;
    }(VertexAttachment));
    var PointAttachment = (function (_super) {
        __extends(_PointAttachment, _super);
        function _PointAttachment(name) {
            var _this = _super.call(this, name) || this;
            _this.x = 0;
            _this.y = 0;
            _this.rotation = 0;
            _this.color = new Color(0.38, 0.94, 0, 1);
            return _this;
        }
        _PointAttachment.prototype.computeWorldPosition = function (bone, point) {
            point.x = this.x * bone.a + this.y * bone.b + bone.worldX;
            point.y = this.x * bone.c + this.y * bone.d + bone.worldY;
            return point;
        };
        _PointAttachment.prototype.computeWorldRotation = function (bone) {
            var r = this.rotation * MathUtils.degRad, cos = Math.cos(r), sin = Math.sin(r);
            var x = cos * bone.a + sin * bone.b;
            var y = cos * bone.c + sin * bone.d;
            return MathUtils.atan2Deg(y, x);
        };
        _PointAttachment.prototype.copy = function () {
            var copy = new _PointAttachment(this.name);
            copy.x = this.x;
            copy.y = this.y;
            copy.rotation = this.rotation;
            copy.color.setFromColor(this.color);
            return copy;
        };
        return _PointAttachment;
    }(VertexAttachment));
    var RegionAttachment = (_l = (function (_super) {
            __extends(_RegionAttachment, _super);
            function _RegionAttachment(name, path) {
                var _this = _super.call(this, name) || this;
                _this.x = 0;
                _this.y = 0;
                _this.scaleX = 1;
                _this.scaleY = 1;
                _this.rotation = 0;
                _this.width = 0;
                _this.height = 0;
                _this.color = new Color(1, 1, 1, 1);
                _this.region = null;
                _this.sequence = null;
                _this.offset = Utils.newFloatArray(8);
                _this.uvs = Utils.newFloatArray(8);
                _this.tempColor = new Color(1, 1, 1, 1);
                _this.path = path;
                return _this;
            }
            _RegionAttachment.prototype.updateRegion = function () {
                if (!this.region)
                    throw new Error("Region not set.");
                var region = this.region;
                var uvs = this.uvs;
                if (region == null) {
                    uvs[0] = 0;
                    uvs[1] = 0;
                    uvs[2] = 0;
                    uvs[3] = 1;
                    uvs[4] = 1;
                    uvs[5] = 1;
                    uvs[6] = 1;
                    uvs[7] = 0;
                    return;
                }
                var regionScaleX = this.width / this.region.originalWidth * this.scaleX;
                var regionScaleY = this.height / this.region.originalHeight * this.scaleY;
                var localX = -this.width / 2 * this.scaleX + this.region.offsetX * regionScaleX;
                var localY = -this.height / 2 * this.scaleY + this.region.offsetY * regionScaleY;
                var localX2 = localX + this.region.width * regionScaleX;
                var localY2 = localY + this.region.height * regionScaleY;
                var radians = this.rotation * MathUtils.degRad;
                var cos = Math.cos(radians);
                var sin = Math.sin(radians);
                var x = this.x, y = this.y;
                var localXCos = localX * cos + x;
                var localXSin = localX * sin;
                var localYCos = localY * cos + y;
                var localYSin = localY * sin;
                var localX2Cos = localX2 * cos + x;
                var localX2Sin = localX2 * sin;
                var localY2Cos = localY2 * cos + y;
                var localY2Sin = localY2 * sin;
                var offset = this.offset;
                offset[0] = localXCos - localYSin;
                offset[1] = localYCos + localXSin;
                offset[2] = localXCos - localY2Sin;
                offset[3] = localY2Cos + localXSin;
                offset[4] = localX2Cos - localY2Sin;
                offset[5] = localY2Cos + localX2Sin;
                offset[6] = localX2Cos - localYSin;
                offset[7] = localYCos + localX2Sin;
                if (region.degrees == 90) {
                    uvs[0] = region.u2;
                    uvs[1] = region.v2;
                    uvs[2] = region.u;
                    uvs[3] = region.v2;
                    uvs[4] = region.u;
                    uvs[5] = region.v;
                    uvs[6] = region.u2;
                    uvs[7] = region.v;
                }
                else {
                    uvs[0] = region.u;
                    uvs[1] = region.v2;
                    uvs[2] = region.u;
                    uvs[3] = region.v;
                    uvs[4] = region.u2;
                    uvs[5] = region.v;
                    uvs[6] = region.u2;
                    uvs[7] = region.v2;
                }
            };
            _RegionAttachment.prototype.computeWorldVertices = function (slot, worldVertices, offset, stride) {
                if (this.sequence != null)
                    this.sequence.apply(slot, this);
                var bone = slot.bone;
                var vertexOffset = this.offset;
                var x = bone.worldX, y = bone.worldY;
                var a = bone.a, b = bone.b, c = bone.c, d = bone.d;
                var offsetX = 0, offsetY = 0;
                offsetX = vertexOffset[0];
                offsetY = vertexOffset[1];
                worldVertices[offset] = offsetX * a + offsetY * b + x;
                worldVertices[offset + 1] = offsetX * c + offsetY * d + y;
                offset += stride;
                offsetX = vertexOffset[2];
                offsetY = vertexOffset[3];
                worldVertices[offset] = offsetX * a + offsetY * b + x;
                worldVertices[offset + 1] = offsetX * c + offsetY * d + y;
                offset += stride;
                offsetX = vertexOffset[4];
                offsetY = vertexOffset[5];
                worldVertices[offset] = offsetX * a + offsetY * b + x;
                worldVertices[offset + 1] = offsetX * c + offsetY * d + y;
                offset += stride;
                offsetX = vertexOffset[6];
                offsetY = vertexOffset[7];
                worldVertices[offset] = offsetX * a + offsetY * b + x;
                worldVertices[offset + 1] = offsetX * c + offsetY * d + y;
            };
            _RegionAttachment.prototype.copy = function () {
                var copy = new _l(this.name, this.path);
                copy.region = this.region;
                copy.x = this.x;
                copy.y = this.y;
                copy.scaleX = this.scaleX;
                copy.scaleY = this.scaleY;
                copy.rotation = this.rotation;
                copy.width = this.width;
                copy.height = this.height;
                Utils.arrayCopy(this.uvs, 0, copy.uvs, 0, 8);
                Utils.arrayCopy(this.offset, 0, copy.offset, 0, 8);
                copy.color.setFromColor(this.color);
                copy.sequence = this.sequence != null ? this.sequence.copy() : null;
                return copy;
            };
            return _RegionAttachment;
        }(Attachment)),
        _l.X1 = 0,
        _l.Y1 = 1,
        _l.C1R = 2,
        _l.C1G = 3,
        _l.C1B = 4,
        _l.C1A = 5,
        _l.U1 = 6,
        _l.V1 = 7,
        _l.X2 = 8,
        _l.Y2 = 9,
        _l.C2R = 10,
        _l.C2G = 11,
        _l.C2B = 12,
        _l.C2A = 13,
        _l.U2 = 14,
        _l.V2 = 15,
        _l.X3 = 16,
        _l.Y3 = 17,
        _l.C3R = 18,
        _l.C3G = 19,
        _l.C3B = 20,
        _l.C3A = 21,
        _l.U3 = 22,
        _l.V3 = 23,
        _l.X4 = 24,
        _l.Y4 = 25,
        _l.C4R = 26,
        _l.C4G = 27,
        _l.C4B = 28,
        _l.C4A = 29,
        _l.U4 = 30,
        _l.V4 = 31,
        _l);
    var AtlasAttachmentLoader = (function () {
        function class_44(atlas) {
            this.atlas = atlas;
        }
        class_44.prototype.loadSequence = function (name, basePath, sequence) {
            var regions = sequence.regions;
            for (var i = 0, n = regions.length; i < n; i++) {
                var path = sequence.getPath(basePath, i);
                var region = this.atlas.findRegion(path);
                if (region == null)
                    throw new Error("Region not found in atlas: " + path + " (sequence: " + name + ")");
                regions[i] = region;
            }
        };
        class_44.prototype.newRegionAttachment = function (skin, name, path, sequence) {
            var attachment = new RegionAttachment(name, path);
            if (sequence != null) {
                this.loadSequence(name, path, sequence);
            }
            else {
                var region = this.atlas.findRegion(path);
                if (!region)
                    throw new Error("Region not found in atlas: " + path + " (region attachment: " + name + ")");
                attachment.region = region;
            }
            return attachment;
        };
        class_44.prototype.newMeshAttachment = function (skin, name, path, sequence) {
            var attachment = new MeshAttachment(name, path);
            if (sequence != null) {
                this.loadSequence(name, path, sequence);
            }
            else {
                var region = this.atlas.findRegion(path);
                if (!region)
                    throw new Error("Region not found in atlas: " + path + " (mesh attachment: " + name + ")");
                attachment.region = region;
            }
            return attachment;
        };
        class_44.prototype.newBoundingBoxAttachment = function (skin, name) {
            return new BoundingBoxAttachment(name);
        };
        class_44.prototype.newPathAttachment = function (skin, name) {
            return new PathAttachment(name);
        };
        class_44.prototype.newPointAttachment = function (skin, name) {
            return new PointAttachment(name);
        };
        class_44.prototype.newClippingAttachment = function (skin, name) {
            return new ClippingAttachment(name);
        };
        return class_44;
    }());
    var BoneData = (function () {
        function class_45(index, name, parent) {
            this.index = 0;
            this.parent = null;
            this.length = 0;
            this.x = 0;
            this.y = 0;
            this.rotation = 0;
            this.scaleX = 1;
            this.scaleY = 1;
            this.shearX = 0;
            this.shearY = 0;
            this.inherit = 0;
            this.skinRequired = false;
            this.color = new Color();
            this.visible = false;
            if (index < 0)
                throw new Error("index must be >= 0.");
            if (!name)
                throw new Error("name cannot be null.");
            this.index = index;
            this.name = name;
            this.parent = parent;
        }
        return class_45;
    }());
    var Inherit = (function (Inherit2) {
        Inherit2[Inherit2["Normal"] = 0] = "Normal";
        Inherit2[Inherit2["OnlyTranslation"] = 1] = "OnlyTranslation";
        Inherit2[Inherit2["NoRotationOrReflection"] = 2] = "NoRotationOrReflection";
        Inherit2[Inherit2["NoScale"] = 3] = "NoScale";
        Inherit2[Inherit2["NoScaleOrReflection"] = 4] = "NoScaleOrReflection";
        return Inherit2;
    })(Inherit || {});
    var Bone = (function () {
        function class_46(data, skeleton, parent) {
            this.parent = null;
            this.children = new Array();
            this.x = 0;
            this.y = 0;
            this.rotation = 0;
            this.scaleX = 0;
            this.scaleY = 0;
            this.shearX = 0;
            this.shearY = 0;
            this.ax = 0;
            this.ay = 0;
            this.arotation = 0;
            this.ascaleX = 0;
            this.ascaleY = 0;
            this.ashearX = 0;
            this.ashearY = 0;
            this.a = 0;
            this.b = 0;
            this.c = 0;
            this.d = 0;
            this.worldY = 0;
            this.worldX = 0;
            this.inherit = 0;
            this.sorted = false;
            this.active = false;
            if (!data)
                throw new Error("data cannot be null.");
            if (!skeleton)
                throw new Error("skeleton cannot be null.");
            this.data = data;
            this.skeleton = skeleton;
            this.parent = parent;
            this.setToSetupPose();
        }
        class_46.prototype.isActive = function () {
            return this.active;
        };
        class_46.prototype.update = function (physics) {
            this.updateWorldTransformWith(this.ax, this.ay, this.arotation, this.ascaleX, this.ascaleY, this.ashearX, this.ashearY);
        };
        class_46.prototype.updateWorldTransform = function () {
            this.updateWorldTransformWith(this.x, this.y, this.rotation, this.scaleX, this.scaleY, this.shearX, this.shearY);
        };
        class_46.prototype.updateWorldTransformWith = function (x, y, rotation, scaleX, scaleY, shearX, shearY) {
            this.ax = x;
            this.ay = y;
            this.arotation = rotation;
            this.ascaleX = scaleX;
            this.ascaleY = scaleY;
            this.ashearX = shearX;
            this.ashearY = shearY;
            var parent = this.parent;
            if (!parent) {
                var skeleton = this.skeleton;
                var sx = skeleton.scaleX, sy = skeleton.scaleY;
                var rx = (rotation + shearX) * MathUtils.degRad;
                var ry = (rotation + 90 + shearY) * MathUtils.degRad;
                this.a = Math.cos(rx) * scaleX * sx;
                this.b = Math.cos(ry) * scaleY * sx;
                this.c = Math.sin(rx) * scaleX * sy;
                this.d = Math.sin(ry) * scaleY * sy;
                this.worldX = x * sx + skeleton.x;
                this.worldY = y * sy + skeleton.y;
                return;
            }
            var pa = parent.a, pb = parent.b, pc = parent.c, pd = parent.d;
            this.worldX = pa * x + pb * y + parent.worldX;
            this.worldY = pc * x + pd * y + parent.worldY;
            switch (this.inherit) {
                case 0: {
                    var rx = (rotation + shearX) * MathUtils.degRad;
                    var ry = (rotation + 90 + shearY) * MathUtils.degRad;
                    var la = Math.cos(rx) * scaleX;
                    var lb = Math.cos(ry) * scaleY;
                    var lc = Math.sin(rx) * scaleX;
                    var ld = Math.sin(ry) * scaleY;
                    this.a = pa * la + pb * lc;
                    this.b = pa * lb + pb * ld;
                    this.c = pc * la + pd * lc;
                    this.d = pc * lb + pd * ld;
                    return;
                }
                case 1: {
                    var rx = (rotation + shearX) * MathUtils.degRad;
                    var ry = (rotation + 90 + shearY) * MathUtils.degRad;
                    this.a = Math.cos(rx) * scaleX;
                    this.b = Math.cos(ry) * scaleY;
                    this.c = Math.sin(rx) * scaleX;
                    this.d = Math.sin(ry) * scaleY;
                    break;
                }
                case 2: {
                    var sx = 1 / this.skeleton.scaleX, sy = 1 / this.skeleton.scaleY;
                    pa *= sx;
                    pc *= sy;
                    var s = pa * pa + pc * pc;
                    var prx = 0;
                    if (s > 1e-4) {
                        s = Math.abs(pa * pd * sy - pb * sx * pc) / s;
                        pb = pc * s;
                        pd = pa * s;
                        prx = Math.atan2(pc, pa) * MathUtils.radDeg;
                    }
                    else {
                        pa = 0;
                        pc = 0;
                        prx = 90 - Math.atan2(pd, pb) * MathUtils.radDeg;
                    }
                    var rx = (rotation + shearX - prx) * MathUtils.degRad;
                    var ry = (rotation + shearY - prx + 90) * MathUtils.degRad;
                    var la = Math.cos(rx) * scaleX;
                    var lb = Math.cos(ry) * scaleY;
                    var lc = Math.sin(rx) * scaleX;
                    var ld = Math.sin(ry) * scaleY;
                    this.a = pa * la - pb * lc;
                    this.b = pa * lb - pb * ld;
                    this.c = pc * la + pd * lc;
                    this.d = pc * lb + pd * ld;
                    break;
                }
                case 3:
                case 4: {
                    rotation *= MathUtils.degRad;
                    var cos = Math.cos(rotation), sin = Math.sin(rotation);
                    var za = (pa * cos + pb * sin) / this.skeleton.scaleX;
                    var zc = (pc * cos + pd * sin) / this.skeleton.scaleY;
                    var s = Math.sqrt(za * za + zc * zc);
                    if (s > 1e-5)
                        s = 1 / s;
                    za *= s;
                    zc *= s;
                    s = Math.sqrt(za * za + zc * zc);
                    if (this.inherit == 3 && pa * pd - pb * pc < 0 != (this.skeleton.scaleX < 0 != this.skeleton.scaleY < 0))
                        s = -s;
                    rotation = Math.PI / 2 + Math.atan2(zc, za);
                    var zb = Math.cos(rotation) * s;
                    var zd = Math.sin(rotation) * s;
                    shearX *= MathUtils.degRad;
                    shearY = (90 + shearY) * MathUtils.degRad;
                    var la = Math.cos(shearX) * scaleX;
                    var lb = Math.cos(shearY) * scaleY;
                    var lc = Math.sin(shearX) * scaleX;
                    var ld = Math.sin(shearY) * scaleY;
                    this.a = za * la + zb * lc;
                    this.b = za * lb + zb * ld;
                    this.c = zc * la + zd * lc;
                    this.d = zc * lb + zd * ld;
                    break;
                }
            }
            this.a *= this.skeleton.scaleX;
            this.b *= this.skeleton.scaleX;
            this.c *= this.skeleton.scaleY;
            this.d *= this.skeleton.scaleY;
        };
        class_46.prototype.setToSetupPose = function () {
            var data = this.data;
            this.x = data.x;
            this.y = data.y;
            this.rotation = data.rotation;
            this.scaleX = data.scaleX;
            this.scaleY = data.scaleY;
            this.shearX = data.shearX;
            this.shearY = data.shearY;
            this.inherit = data.inherit;
        };
        class_46.prototype.updateAppliedTransform = function () {
            var parent = this.parent;
            if (!parent) {
                this.ax = this.worldX - this.skeleton.x;
                this.ay = this.worldY - this.skeleton.y;
                this.arotation = Math.atan2(this.c, this.a) * MathUtils.radDeg;
                this.ascaleX = Math.sqrt(this.a * this.a + this.c * this.c);
                this.ascaleY = Math.sqrt(this.b * this.b + this.d * this.d);
                this.ashearX = 0;
                this.ashearY = Math.atan2(this.a * this.b + this.c * this.d, this.a * this.d - this.b * this.c) * MathUtils.radDeg;
                return;
            }
            var pa = parent.a, pb = parent.b, pc = parent.c, pd = parent.d;
            var pid = 1 / (pa * pd - pb * pc);
            var ia = pd * pid, ib = pb * pid, ic = pc * pid, id = pa * pid;
            var dx = this.worldX - parent.worldX, dy = this.worldY - parent.worldY;
            this.ax = dx * ia - dy * ib;
            this.ay = dy * id - dx * ic;
            var ra, rb, rc, rd;
            if (this.inherit == 1) {
                ra = this.a;
                rb = this.b;
                rc = this.c;
                rd = this.d;
            }
            else {
                switch (this.inherit) {
                    case 2: {
                        var s2 = Math.abs(pa * pd - pb * pc) / (pa * pa + pc * pc);
                        pb = -pc * this.skeleton.scaleX * s2 / this.skeleton.scaleY;
                        pd = pa * this.skeleton.scaleY * s2 / this.skeleton.scaleX;
                        pid = 1 / (pa * pd - pb * pc);
                        ia = pd * pid;
                        ib = pb * pid;
                        break;
                    }
                    case 3:
                    case 4:
                        var cos = MathUtils.cosDeg(this.rotation), sin = MathUtils.sinDeg(this.rotation);
                        pa = (pa * cos + pb * sin) / this.skeleton.scaleX;
                        pc = (pc * cos + pd * sin) / this.skeleton.scaleY;
                        var s = Math.sqrt(pa * pa + pc * pc);
                        if (s > 1e-5)
                            s = 1 / s;
                        pa *= s;
                        pc *= s;
                        s = Math.sqrt(pa * pa + pc * pc);
                        if (this.inherit == 3 && pid < 0 != (this.skeleton.scaleX < 0 != this.skeleton.scaleY < 0))
                            s = -s;
                        var r = MathUtils.PI / 2 + Math.atan2(pc, pa);
                        pb = Math.cos(r) * s;
                        pd = Math.sin(r) * s;
                        pid = 1 / (pa * pd - pb * pc);
                        ia = pd * pid;
                        ib = pb * pid;
                        ic = pc * pid;
                        id = pa * pid;
                }
                ra = ia * this.a - ib * this.c;
                rb = ia * this.b - ib * this.d;
                rc = id * this.c - ic * this.a;
                rd = id * this.d - ic * this.b;
            }
            this.ashearX = 0;
            this.ascaleX = Math.sqrt(ra * ra + rc * rc);
            if (this.ascaleX > 1e-4) {
                var det = ra * rd - rb * rc;
                this.ascaleY = det / this.ascaleX;
                this.ashearY = -Math.atan2(ra * rb + rc * rd, det) * MathUtils.radDeg;
                this.arotation = Math.atan2(rc, ra) * MathUtils.radDeg;
            }
            else {
                this.ascaleX = 0;
                this.ascaleY = Math.sqrt(rb * rb + rd * rd);
                this.ashearY = 0;
                this.arotation = 90 - Math.atan2(rd, rb) * MathUtils.radDeg;
            }
        };
        class_46.prototype.getWorldRotationX = function () {
            return Math.atan2(this.c, this.a) * MathUtils.radDeg;
        };
        class_46.prototype.getWorldRotationY = function () {
            return Math.atan2(this.d, this.b) * MathUtils.radDeg;
        };
        class_46.prototype.getWorldScaleX = function () {
            return Math.sqrt(this.a * this.a + this.c * this.c);
        };
        class_46.prototype.getWorldScaleY = function () {
            return Math.sqrt(this.b * this.b + this.d * this.d);
        };
        class_46.prototype.worldToLocal = function (world) {
            var invDet = 1 / (this.a * this.d - this.b * this.c);
            var x = world.x - this.worldX, y = world.y - this.worldY;
            world.x = x * this.d * invDet - y * this.b * invDet;
            world.y = y * this.a * invDet - x * this.c * invDet;
            return world;
        };
        class_46.prototype.localToWorld = function (local) {
            var x = local.x, y = local.y;
            local.x = x * this.a + y * this.b + this.worldX;
            local.y = x * this.c + y * this.d + this.worldY;
            return local;
        };
        class_46.prototype.worldToParent = function (world) {
            if (world == null)
                throw new Error("world cannot be null.");
            return this.parent == null ? world : this.parent.worldToLocal(world);
        };
        class_46.prototype.parentToWorld = function (world) {
            if (world == null)
                throw new Error("world cannot be null.");
            return this.parent == null ? world : this.parent.localToWorld(world);
        };
        class_46.prototype.worldToLocalRotation = function (worldRotation) {
            var sin = MathUtils.sinDeg(worldRotation), cos = MathUtils.cosDeg(worldRotation);
            return Math.atan2(this.a * sin - this.c * cos, this.d * cos - this.b * sin) * MathUtils.radDeg + this.rotation - this.shearX;
        };
        class_46.prototype.localToWorldRotation = function (localRotation) {
            localRotation -= this.rotation - this.shearX;
            var sin = MathUtils.sinDeg(localRotation), cos = MathUtils.cosDeg(localRotation);
            return Math.atan2(cos * this.c + sin * this.d, cos * this.a + sin * this.b) * MathUtils.radDeg;
        };
        class_46.prototype.rotateWorld = function (degrees) {
            degrees *= MathUtils.degRad;
            var sin = Math.sin(degrees), cos = Math.cos(degrees);
            var ra = this.a, rb = this.b;
            this.a = cos * ra - sin * this.c;
            this.b = cos * rb - sin * this.d;
            this.c = sin * ra + cos * this.c;
            this.d = sin * rb + cos * this.d;
        };
        return class_46;
    }());
    var ConstraintData = (function () {
        function ConstraintData(name, order, skinRequired) {
            this.name = name;
            this.order = order;
            this.skinRequired = skinRequired;
        }
        return ConstraintData;
    }());
    var AssetManagerBase = (function () {
        function class_47(textureLoader, pathPrefix, downloader, cache) {
            if (pathPrefix === void 0) { pathPrefix = ""; }
            if (downloader === void 0) { downloader = new Downloader(); }
            if (cache === void 0) { cache = new AssetCache(); }
            this.pathPrefix = "";
            this.errors = {};
            this.toLoad = 0;
            this.loaded = 0;
            this.textureLoader = textureLoader;
            this.pathPrefix = pathPrefix;
            this.downloader = downloader;
            this.cache = cache;
        }
        class_47.prototype.start = function (path) {
            this.toLoad++;
            return this.pathPrefix + path;
        };
        class_47.prototype.success = function (callback, path, asset) {
            this.toLoad--;
            this.loaded++;
            this.cache.assets[path] = asset;
            this.cache.assetsRefCount[path] = (this.cache.assetsRefCount[path] || 0) + 1;
            if (callback)
                callback(path, asset);
        };
        class_47.prototype.error = function (callback, path, message) {
            this.toLoad--;
            this.loaded++;
            this.errors[path] = message;
            if (callback)
                callback(path, message);
        };
        class_47.prototype.loadAll = function () {
            var _this = this;
            var promise = new Promise(function (resolve, reject) {
                var check = function () {
                    if (_this.isLoadingComplete()) {
                        if (_this.hasErrors())
                            reject(_this.errors);
                        else
                            resolve(_this);
                        return;
                    }
                    requestAnimationFrame(check);
                };
                requestAnimationFrame(check);
            });
            return promise;
        };
        class_47.prototype.setRawDataURI = function (path, data) {
            this.downloader.rawDataUris[this.pathPrefix + path] = data;
        };
        class_47.prototype.loadBinary = function (path, success, error) {
            var _this = this;
            if (success === void 0) { success = function () {
            }; }
            if (error === void 0) { error = function () {
            }; }
            path = this.start(path);
            if (this.reuseAssets(path, success, error))
                return;
            this.cache.assetsLoaded[path] = new Promise(function (resolve, reject) {
                _this.downloader.downloadBinary(path, function (data) {
                    _this.success(success, path, data);
                    resolve(data);
                }, function (status, responseText) {
                    var errorMsg = "Couldn't load binary ".concat(path, ": status ").concat(status, ", ").concat(responseText);
                    _this.error(error, path, errorMsg);
                    reject(errorMsg);
                });
            });
        };
        class_47.prototype.loadText = function (path, success, error) {
            var _this = this;
            if (success === void 0) { success = function () {
            }; }
            if (error === void 0) { error = function () {
            }; }
            path = this.start(path);
            this.downloader.downloadText(path, function (data) {
                _this.success(success, path, data);
            }, function (status, responseText) {
                _this.error(error, path, "Couldn't load text ".concat(path, ": status ").concat(status, ", ").concat(responseText));
            });
        };
        class_47.prototype.loadJson = function (path, success, error) {
            var _this = this;
            if (success === void 0) { success = function () {
            }; }
            if (error === void 0) { error = function () {
            }; }
            path = this.start(path);
            if (this.reuseAssets(path, success, error))
                return;
            this.cache.assetsLoaded[path] = new Promise(function (resolve, reject) {
                _this.downloader.downloadJson(path, function (data) {
                    _this.success(success, path, data);
                    resolve(data);
                }, function (status, responseText) {
                    var errorMsg = "Couldn't load JSON ".concat(path, ": status ").concat(status, ", ").concat(responseText);
                    _this.error(error, path, errorMsg);
                    reject(errorMsg);
                });
            });
        };
        class_47.prototype.reuseAssets = function (path, success, error) {
            var _this = this;
            if (success === void 0) { success = function () {
            }; }
            if (error === void 0) { error = function () {
            }; }
            var loadedStatus = this.cache.assetsLoaded[path];
            var alreadyExistsOrLoading = loadedStatus !== void 0;
            if (alreadyExistsOrLoading) {
                this.cache.assetsLoaded[path] = loadedStatus.then(function (data) {
                    data = data instanceof Image || data instanceof ImageBitmap ? _this.textureLoader(data) : data;
                    _this.success(success, path, data);
                    return data;
                }).catch(function (errorMsg) { return _this.error(error, path, errorMsg); });
            }
            return alreadyExistsOrLoading;
        };
        class_47.prototype.loadTexture = function (path, success, error) {
            var _this = this;
            if (success === void 0) { success = function () {
            }; }
            if (error === void 0) { error = function () {
            }; }
            path = this.start(path);
            if (this.reuseAssets(path, success, error))
                return;
            this.cache.assetsLoaded[path] = new Promise(function (resolve, reject) {
                var isBrowser = !!(typeof window !== "undefined" && typeof navigator !== "undefined" && window.document);
                var isWebWorker = !isBrowser;
                if (isWebWorker) {
                    fetch(path, { mode: "cors" }).then(function (response) {
                        if (response.ok)
                            return response.blob();
                        var errorMsg = "Couldn't load image: ".concat(path);
                        _this.error(error, path, "Couldn't load image: ".concat(path));
                        reject(errorMsg);
                    }).then(function (blob) {
                        return blob ? createImageBitmap(blob, { premultiplyAlpha: "none", colorSpaceConversion: "none" }) : null;
                    }).then(function (bitmap) {
                        if (bitmap) {
                            var texture = _this.createTexture(path, bitmap);
                            _this.success(success, path, texture);
                            resolve(texture);
                        }
                        ;
                    });
                }
                else {
                    var image_1 = new Image();
                    image_1.crossOrigin = "anonymous";
                    image_1.onload = function () {
                        var texture = _this.createTexture(path, image_1);
                        _this.success(success, path, texture);
                        resolve(texture);
                    };
                    image_1.onerror = function () {
                        var errorMsg = "Couldn't load image: ".concat(path);
                        _this.error(error, path, errorMsg);
                        reject(errorMsg);
                    };
                    if (_this.downloader.rawDataUris[path])
                        path = _this.downloader.rawDataUris[path];
                    image_1.src = path;
                }
            });
        };
        class_47.prototype.loadTextureAtlas = function (path, success, error, fileAlias) {
            var _this = this;
            if (success === void 0) { success = function () {
            }; }
            if (error === void 0) { error = function () {
            }; }
            var index = path.lastIndexOf("/");
            var parent = index >= 0 ? path.substring(0, index + 1) : "";
            path = this.start(path);
            if (this.reuseAssets(path, success, error))
                return;
            this.cache.assetsLoaded[path] = new Promise(function (resolve, reject) {
                _this.downloader.downloadText(path, function (atlasText) {
                    var e_6, _q;
                    try {
                        var atlas_1 = _this.createTextureAtlas(path, atlasText);
                        var toLoad_1 = atlas_1.pages.length, abort_1 = false;
                        if (toLoad_1 === 0) {
                            _this.success(success, path, atlas_1);
                            resolve(atlas_1);
                            return;
                        }
                        var _loop_2 = function (page) {
                            _this.loadTexture(!fileAlias ? parent + page.name : fileAlias[page.name], function (imagePath, texture) {
                                if (!abort_1) {
                                    page.setTexture(texture);
                                    if (--toLoad_1 == 0) {
                                        _this.success(success, path, atlas_1);
                                        resolve(atlas_1);
                                    }
                                }
                            }, function (imagePath, message) {
                                if (!abort_1) {
                                    var errorMsg = "Couldn't load texture ".concat(path, " page image: ").concat(imagePath);
                                    _this.error(error, path, errorMsg);
                                    reject(errorMsg);
                                }
                                abort_1 = true;
                            });
                        };
                        try {
                            for (var _r = __values(atlas_1.pages), _s = _r.next(); !_s.done; _s = _r.next()) {
                                var page = _s.value;
                                _loop_2(page);
                            }
                        }
                        catch (e_6_1) { e_6 = { error: e_6_1 }; }
                        finally {
                            try {
                                if (_s && !_s.done && (_q = _r.return)) _q.call(_r);
                            }
                            finally { if (e_6) throw e_6.error; }
                        }
                    }
                    catch (e) {
                        var errorMsg = "Couldn't parse texture atlas ".concat(path, ": ").concat(e.message);
                        _this.error(error, path, errorMsg);
                        reject(errorMsg);
                    }
                }, function (status, responseText) {
                    var errorMsg = "Couldn't load texture atlas ".concat(path, ": status ").concat(status, ", ").concat(responseText);
                    _this.error(error, path, errorMsg);
                    reject(errorMsg);
                });
            });
        };
        class_47.prototype.loadTextureAtlasButNoTextures = function (path, success, error, fileAlias) {
            var _this = this;
            if (success === void 0) { success = function () {
            }; }
            if (error === void 0) { error = function () {
            }; }
            path = this.start(path);
            if (this.reuseAssets(path, success, error))
                return;
            this.cache.assetsLoaded[path] = new Promise(function (resolve, reject) {
                _this.downloader.downloadText(path, function (atlasText) {
                    try {
                        var atlas = _this.createTextureAtlas(path, atlasText);
                        _this.success(success, path, atlas);
                        resolve(atlas);
                    }
                    catch (e) {
                        var errorMsg = "Couldn't parse texture atlas ".concat(path, ": ").concat(e.message);
                        _this.error(error, path, errorMsg);
                        reject(errorMsg);
                    }
                }, function (status, responseText) {
                    var errorMsg = "Couldn't load texture atlas ".concat(path, ": status ").concat(status, ", ").concat(responseText);
                    _this.error(error, path, errorMsg);
                    reject(errorMsg);
                });
            });
        };
        class_47.prototype.loadBinaryAsync = function (path) {
            return __awaiter(this, void 0, void 0, function () {
                var _this = this;
                return __generator(this, function (_q) {
                    return [2, new Promise(function (resolve, reject) {
                            _this.loadBinary(path, function (_, binary) { return resolve(binary); }, function (_, message) { return reject(message); });
                        })];
                });
            });
        };
        class_47.prototype.loadJsonAsync = function (path) {
            return __awaiter(this, void 0, void 0, function () {
                var _this = this;
                return __generator(this, function (_q) {
                    return [2, new Promise(function (resolve, reject) {
                            _this.loadJson(path, function (_, object) { return resolve(object); }, function (_, message) { return reject(message); });
                        })];
                });
            });
        };
        class_47.prototype.loadTextureAsync = function (path) {
            return __awaiter(this, void 0, void 0, function () {
                var _this = this;
                return __generator(this, function (_q) {
                    return [2, new Promise(function (resolve, reject) {
                            _this.loadTexture(path, function (_, texture) { return resolve(texture); }, function (_, message) { return reject(message); });
                        })];
                });
            });
        };
        class_47.prototype.loadTextureAtlasAsync = function (path) {
            return __awaiter(this, void 0, void 0, function () {
                var _this = this;
                return __generator(this, function (_q) {
                    return [2, new Promise(function (resolve, reject) {
                            _this.loadTextureAtlas(path, function (_, atlas) { return resolve(atlas); }, function (_, message) { return reject(message); });
                        })];
                });
            });
        };
        class_47.prototype.loadTextureAtlasButNoTexturesAsync = function (path) {
            return __awaiter(this, void 0, void 0, function () {
                var _this = this;
                return __generator(this, function (_q) {
                    return [2, new Promise(function (resolve, reject) {
                            _this.loadTextureAtlasButNoTextures(path, function (_, atlas) { return resolve(atlas); }, function (_, message) { return reject(message); });
                        })];
                });
            });
        };
        class_47.prototype.setCache = function (cache) {
            this.cache = cache;
        };
        class_47.prototype.get = function (path) {
            return this.cache.assets[this.pathPrefix + path];
        };
        class_47.prototype.require = function (path) {
            path = this.pathPrefix + path;
            var asset = this.cache.assets[path];
            if (asset)
                return asset;
            var error = this.errors[path];
            throw Error("Asset not found: " + path + (error ? "\n" + error : ""));
        };
        class_47.prototype.remove = function (path) {
            path = this.pathPrefix + path;
            var asset = this.cache.assets[path];
            if (asset.dispose)
                asset.dispose();
            delete this.cache.assets[path];
            delete this.cache.assetsRefCount[path];
            delete this.cache.assetsLoaded[path];
            return asset;
        };
        class_47.prototype.removeAll = function () {
            for (var path in this.cache.assets) {
                var asset = this.cache.assets[path];
                if (asset.dispose)
                    asset.dispose();
            }
            this.cache.assets = {};
            this.cache.assetsLoaded = {};
            this.cache.assetsRefCount = {};
        };
        class_47.prototype.isLoadingComplete = function () {
            return this.toLoad == 0;
        };
        class_47.prototype.getToLoad = function () {
            return this.toLoad;
        };
        class_47.prototype.getLoaded = function () {
            return this.loaded;
        };
        class_47.prototype.dispose = function () {
            this.removeAll();
        };
        class_47.prototype.disposeAsset = function (path) {
            var asset = this.cache.assets[path];
            if (asset instanceof TextureAtlas) {
                asset.dispose();
                return;
            }
            this.disposeAssetInternal(path);
        };
        class_47.prototype.hasErrors = function () {
            return Object.keys(this.errors).length > 0;
        };
        class_47.prototype.getErrors = function () {
            return this.errors;
        };
        class_47.prototype.disposeAssetInternal = function (path) {
            if (this.cache.assetsRefCount[path] > 0 && --this.cache.assetsRefCount[path] === 0) {
                return this.remove(path);
            }
        };
        class_47.prototype.createTextureAtlas = function (path, atlasText) {
            var _this = this;
            var atlas = new TextureAtlas(atlasText);
            atlas.dispose = function () {
                var e_7, _q;
                var _r;
                if (_this.cache.assetsRefCount[path] <= 0)
                    return;
                _this.disposeAssetInternal(path);
                try {
                    for (var _s = __values(atlas.pages), _t = _s.next(); !_t.done; _t = _s.next()) {
                        var page = _t.value;
                        (_r = page.texture) === null || _r === void 0 ? void 0 : _r.dispose();
                    }
                }
                catch (e_7_1) { e_7 = { error: e_7_1 }; }
                finally {
                    try {
                        if (_t && !_t.done && (_q = _s.return)) _q.call(_s);
                    }
                    finally { if (e_7) throw e_7.error; }
                }
            };
            return atlas;
        };
        class_47.prototype.createTexture = function (path, image) {
            var _this = this;
            var texture = this.textureLoader(image);
            var textureDispose = texture.dispose.bind(texture);
            texture.dispose = function () {
                if (_this.disposeAssetInternal(path))
                    textureDispose();
            };
            return texture;
        };
        return class_47;
    }());
    var AssetCache = (_m = (function () {
            function _AssetCache() {
                this.assets = {};
                this.assetsRefCount = {};
                this.assetsLoaded = {};
            }
            _AssetCache.getCache = function (id) {
                var cache = _m.AVAILABLE_CACHES.get(id);
                if (cache)
                    return cache;
                var newCache = new _m();
                _m.AVAILABLE_CACHES.set(id, newCache);
                return newCache;
            };
            _AssetCache.prototype.addAsset = function (path, asset) {
                return __awaiter(this, void 0, void 0, function () {
                    var _q, _r;
                    return __generator(this, function (_s) {
                        switch (_s.label) {
                            case 0:
                                this.assetsLoaded[path] = Promise.resolve(asset);
                                _q = this.assets;
                                _r = path;
                                return [4, asset];
                            case 1:
                                _q[_r] = _s.sent();
                                return [2];
                        }
                    });
                });
            };
            return _AssetCache;
        }()),
        _m.AVAILABLE_CACHES = new Map(),
        _m);
    var Downloader = (function () {
        function class_48() {
            this.callbacks = {};
            this.rawDataUris = {};
        }
        class_48.prototype.dataUriToString = function (dataUri) {
            if (!dataUri.startsWith("data:")) {
                throw new Error("Not a data URI.");
            }
            var base64Idx = dataUri.indexOf("base64,");
            if (base64Idx != -1) {
                base64Idx += "base64,".length;
                return atob(dataUri.substr(base64Idx));
            }
            else {
                return dataUri.substr(dataUri.indexOf(",") + 1);
            }
        };
        class_48.prototype.base64ToUint8Array = function (base64) {
            var binary_string = window.atob(base64);
            var len = binary_string.length;
            var bytes = new Uint8Array(len);
            for (var i = 0; i < len; i++) {
                bytes[i] = binary_string.charCodeAt(i);
            }
            return bytes;
        };
        class_48.prototype.dataUriToUint8Array = function (dataUri) {
            if (!dataUri.startsWith("data:")) {
                throw new Error("Not a data URI.");
            }
            var base64Idx = dataUri.indexOf("base64,");
            if (base64Idx == -1)
                throw new Error("Not a binary data URI.");
            base64Idx += "base64,".length;
            return this.base64ToUint8Array(dataUri.substr(base64Idx));
        };
        class_48.prototype.downloadText = function (url, success, error) {
            var _this = this;
            if (this.start(url, success, error))
                return;
            var rawDataUri = this.rawDataUris[url];
            if (rawDataUri && !rawDataUri.includes(".")) {
                try {
                    this.finish(url, 200, this.dataUriToString(rawDataUri));
                }
                catch (e) {
                    this.finish(url, 400, JSON.stringify(e));
                }
                return;
            }
            var request = new XMLHttpRequest();
            request.overrideMimeType("text/html");
            request.open("GET", rawDataUri ? rawDataUri : url, true);
            var done = function () {
                _this.finish(url, request.status, request.responseText);
            };
            request.onload = done;
            request.onerror = done;
            request.send();
        };
        class_48.prototype.downloadJson = function (url, success, error) {
            this.downloadText(url, function (data) {
                success(JSON.parse(data));
            }, error);
        };
        class_48.prototype.downloadBinary = function (url, success, error) {
            var _this = this;
            if (this.start(url, success, error))
                return;
            var rawDataUri = this.rawDataUris[url];
            if (rawDataUri && !rawDataUri.includes(".")) {
                try {
                    this.finish(url, 200, this.dataUriToUint8Array(rawDataUri));
                }
                catch (e) {
                    this.finish(url, 400, JSON.stringify(e));
                }
                return;
            }
            var request = new XMLHttpRequest();
            request.open("GET", rawDataUri ? rawDataUri : url, true);
            request.responseType = "arraybuffer";
            var onerror = function () {
                _this.finish(url, request.status, request.response);
            };
            request.onload = function () {
                if (request.status == 200 || request.status == 0)
                    _this.finish(url, 200, new Uint8Array(request.response));
                else
                    onerror();
            };
            request.onerror = onerror;
            request.send();
        };
        class_48.prototype.start = function (url, success, error) {
            var callbacks = this.callbacks[url];
            try {
                if (callbacks)
                    return true;
                this.callbacks[url] = callbacks = [];
            }
            finally {
                callbacks.push(success, error);
            }
        };
        class_48.prototype.finish = function (url, status, data) {
            var callbacks = this.callbacks[url];
            delete this.callbacks[url];
            var args = status == 200 || status == 0 ? [data] : [status, data];
            for (var i = args.length - 1, n = callbacks.length; i < n; i += 2)
                callbacks[i].apply(null, args);
        };
        return class_48;
    }());
    var Event = (function () {
        function class_49(time, data) {
            this.intValue = 0;
            this.floatValue = 0;
            this.stringValue = null;
            this.time = 0;
            this.volume = 0;
            this.balance = 0;
            if (!data)
                throw new Error("data cannot be null.");
            this.time = time;
            this.data = data;
        }
        return class_49;
    }());
    var EventData = (function () {
        function class_50(name) {
            this.intValue = 0;
            this.floatValue = 0;
            this.stringValue = null;
            this.audioPath = null;
            this.volume = 0;
            this.balance = 0;
            this.name = name;
        }
        return class_50;
    }());
    var IkConstraint = (function () {
        function class_51(data, skeleton) {
            this.bendDirection = 0;
            this.compress = false;
            this.stretch = false;
            this.mix = 1;
            this.softness = 0;
            this.active = false;
            if (!data)
                throw new Error("data cannot be null.");
            if (!skeleton)
                throw new Error("skeleton cannot be null.");
            this.data = data;
            this.bones = new Array();
            for (var i = 0; i < data.bones.length; i++) {
                var bone = skeleton.findBone(data.bones[i].name);
                if (!bone)
                    throw new Error("Couldn't find bone ".concat(data.bones[i].name));
                this.bones.push(bone);
            }
            var target = skeleton.findBone(data.target.name);
            if (!target)
                throw new Error("Couldn't find bone ".concat(data.target.name));
            this.target = target;
            this.mix = data.mix;
            this.softness = data.softness;
            this.bendDirection = data.bendDirection;
            this.compress = data.compress;
            this.stretch = data.stretch;
        }
        class_51.prototype.isActive = function () {
            return this.active;
        };
        class_51.prototype.setToSetupPose = function () {
            var data = this.data;
            this.mix = data.mix;
            this.softness = data.softness;
            this.bendDirection = data.bendDirection;
            this.compress = data.compress;
            this.stretch = data.stretch;
        };
        class_51.prototype.update = function (physics) {
            if (this.mix == 0)
                return;
            var target = this.target;
            var bones = this.bones;
            switch (bones.length) {
                case 1:
                    this.apply1(bones[0], target.worldX, target.worldY, this.compress, this.stretch, this.data.uniform, this.mix);
                    break;
                case 2:
                    this.apply2(bones[0], bones[1], target.worldX, target.worldY, this.bendDirection, this.stretch, this.data.uniform, this.softness, this.mix);
                    break;
            }
        };
        class_51.prototype.apply1 = function (bone, targetX, targetY, compress, stretch, uniform, alpha) {
            var p = bone.parent;
            if (!p)
                throw new Error("IK bone must have parent.");
            var pa = p.a, pb = p.b, pc = p.c, pd = p.d;
            var rotationIK = -bone.ashearX - bone.arotation, tx = 0, ty = 0;
            switch (bone.inherit) {
                case 1:
                    tx = (targetX - bone.worldX) * MathUtils.signum(bone.skeleton.scaleX);
                    ty = (targetY - bone.worldY) * MathUtils.signum(bone.skeleton.scaleY);
                    break;
                case 2:
                    var s = Math.abs(pa * pd - pb * pc) / Math.max(1e-4, pa * pa + pc * pc);
                    var sa = pa / bone.skeleton.scaleX;
                    var sc = pc / bone.skeleton.scaleY;
                    pb = -sc * s * bone.skeleton.scaleX;
                    pd = sa * s * bone.skeleton.scaleY;
                    rotationIK += Math.atan2(sc, sa) * MathUtils.radDeg;
                default:
                    var x = targetX - p.worldX, y = targetY - p.worldY;
                    var d = pa * pd - pb * pc;
                    if (Math.abs(d) <= 1e-4) {
                        tx = 0;
                        ty = 0;
                    }
                    else {
                        tx = (x * pd - y * pb) / d - bone.ax;
                        ty = (y * pa - x * pc) / d - bone.ay;
                    }
            }
            rotationIK += Math.atan2(ty, tx) * MathUtils.radDeg;
            if (bone.ascaleX < 0)
                rotationIK += 180;
            if (rotationIK > 180)
                rotationIK -= 360;
            else if (rotationIK < -180)
                rotationIK += 360;
            var sx = bone.ascaleX, sy = bone.ascaleY;
            if (compress || stretch) {
                switch (bone.inherit) {
                    case 3:
                    case 4:
                        tx = targetX - bone.worldX;
                        ty = targetY - bone.worldY;
                }
                var b = bone.data.length * sx;
                if (b > 1e-4) {
                    var dd = tx * tx + ty * ty;
                    if (compress && dd < b * b || stretch && dd > b * b) {
                        var s = (Math.sqrt(dd) / b - 1) * alpha + 1;
                        sx *= s;
                        if (uniform)
                            sy *= s;
                    }
                }
            }
            bone.updateWorldTransformWith(bone.ax, bone.ay, bone.arotation + rotationIK * alpha, sx, sy, bone.ashearX, bone.ashearY);
        };
        class_51.prototype.apply2 = function (parent, child, targetX, targetY, bendDir, stretch, uniform, softness, alpha) {
            if (parent.inherit != 0 || child.inherit != 0)
                return;
            var px = parent.ax, py = parent.ay, psx = parent.ascaleX, psy = parent.ascaleY, sx = psx, sy = psy, csx = child.ascaleX;
            var os1 = 0, os2 = 0, s2 = 0;
            if (psx < 0) {
                psx = -psx;
                os1 = 180;
                s2 = -1;
            }
            else {
                os1 = 0;
                s2 = 1;
            }
            if (psy < 0) {
                psy = -psy;
                s2 = -s2;
            }
            if (csx < 0) {
                csx = -csx;
                os2 = 180;
            }
            else
                os2 = 0;
            var cx = child.ax, cy = 0, cwx = 0, cwy = 0, a = parent.a, b = parent.b, c = parent.c, d = parent.d;
            var u = Math.abs(psx - psy) <= 1e-4;
            if (!u || stretch) {
                cy = 0;
                cwx = a * cx + parent.worldX;
                cwy = c * cx + parent.worldY;
            }
            else {
                cy = child.ay;
                cwx = a * cx + b * cy + parent.worldX;
                cwy = c * cx + d * cy + parent.worldY;
            }
            var pp = parent.parent;
            if (!pp)
                throw new Error("IK parent must itself have a parent.");
            a = pp.a;
            b = pp.b;
            c = pp.c;
            d = pp.d;
            var id = a * d - b * c, x = cwx - pp.worldX, y = cwy - pp.worldY;
            id = Math.abs(id) <= 1e-4 ? 0 : 1 / id;
            var dx = (x * d - y * b) * id - px, dy = (y * a - x * c) * id - py;
            var l1 = Math.sqrt(dx * dx + dy * dy), l2 = child.data.length * csx, a1, a2;
            if (l1 < 1e-4) {
                this.apply1(parent, targetX, targetY, false, stretch, false, alpha);
                child.updateWorldTransformWith(cx, cy, 0, child.ascaleX, child.ascaleY, child.ashearX, child.ashearY);
                return;
            }
            x = targetX - pp.worldX;
            y = targetY - pp.worldY;
            var tx = (x * d - y * b) * id - px, ty = (y * a - x * c) * id - py;
            var dd = tx * tx + ty * ty;
            if (softness != 0) {
                softness *= psx * (csx + 1) * 0.5;
                var td = Math.sqrt(dd), sd = td - l1 - l2 * psx + softness;
                if (sd > 0) {
                    var p = Math.min(1, sd / (softness * 2)) - 1;
                    p = (sd - softness * (1 - p * p)) / td;
                    tx -= p * tx;
                    ty -= p * ty;
                    dd = tx * tx + ty * ty;
                }
            }
            outer: if (u) {
                l2 *= psx;
                var cos = (dd - l1 * l1 - l2 * l2) / (2 * l1 * l2);
                if (cos < -1) {
                    cos = -1;
                    a2 = Math.PI * bendDir;
                }
                else if (cos > 1) {
                    cos = 1;
                    a2 = 0;
                    if (stretch) {
                        a = (Math.sqrt(dd) / (l1 + l2) - 1) * alpha + 1;
                        sx *= a;
                        if (uniform)
                            sy *= a;
                    }
                }
                else
                    a2 = Math.acos(cos) * bendDir;
                a = l1 + l2 * cos;
                b = l2 * Math.sin(a2);
                a1 = Math.atan2(ty * a - tx * b, tx * a + ty * b);
            }
            else {
                a = psx * l2;
                b = psy * l2;
                var aa = a * a, bb = b * b, ta = Math.atan2(ty, tx);
                c = bb * l1 * l1 + aa * dd - aa * bb;
                var c1 = -2 * bb * l1, c2 = bb - aa;
                d = c1 * c1 - 4 * c2 * c;
                if (d >= 0) {
                    var q = Math.sqrt(d);
                    if (c1 < 0)
                        q = -q;
                    q = -(c1 + q) * 0.5;
                    var r0 = q / c2, r1 = c / q;
                    var r = Math.abs(r0) < Math.abs(r1) ? r0 : r1;
                    r0 = dd - r * r;
                    if (r0 >= 0) {
                        y = Math.sqrt(r0) * bendDir;
                        a1 = ta - Math.atan2(y, r);
                        a2 = Math.atan2(y / psy, (r - l1) / psx);
                        break outer;
                    }
                }
                var minAngle = MathUtils.PI, minX = l1 - a, minDist = minX * minX, minY = 0;
                var maxAngle = 0, maxX = l1 + a, maxDist = maxX * maxX, maxY = 0;
                c = -a * l1 / (aa - bb);
                if (c >= -1 && c <= 1) {
                    c = Math.acos(c);
                    x = a * Math.cos(c) + l1;
                    y = b * Math.sin(c);
                    d = x * x + y * y;
                    if (d < minDist) {
                        minAngle = c;
                        minDist = d;
                        minX = x;
                        minY = y;
                    }
                    if (d > maxDist) {
                        maxAngle = c;
                        maxDist = d;
                        maxX = x;
                        maxY = y;
                    }
                }
                if (dd <= (minDist + maxDist) * 0.5) {
                    a1 = ta - Math.atan2(minY * bendDir, minX);
                    a2 = minAngle * bendDir;
                }
                else {
                    a1 = ta - Math.atan2(maxY * bendDir, maxX);
                    a2 = maxAngle * bendDir;
                }
            }
            var os = Math.atan2(cy, cx) * s2;
            var rotation = parent.arotation;
            a1 = (a1 - os) * MathUtils.radDeg + os1 - rotation;
            if (a1 > 180)
                a1 -= 360;
            else if (a1 < -180)
                a1 += 360;
            parent.updateWorldTransformWith(px, py, rotation + a1 * alpha, sx, sy, 0, 0);
            rotation = child.arotation;
            a2 = ((a2 + os) * MathUtils.radDeg - child.ashearX) * s2 + os2 - rotation;
            if (a2 > 180)
                a2 -= 360;
            else if (a2 < -180)
                a2 += 360;
            child.updateWorldTransformWith(cx, cy, rotation + a2 * alpha, child.ascaleX, child.ascaleY, child.ashearX, child.ashearY);
        };
        return class_51;
    }());
    var IkConstraintData = (function (_super) {
        __extends(class_52, _super);
        function class_52(name) {
            var _this = _super.call(this, name, 0, false) || this;
            _this.bones = new Array();
            _this._target = null;
            _this.bendDirection = 0;
            _this.compress = false;
            _this.stretch = false;
            _this.uniform = false;
            _this.mix = 0;
            _this.softness = 0;
            return _this;
        }
        Object.defineProperty(class_52.prototype, "target", {
            get: function () {
                if (!this._target)
                    throw new Error("BoneData not set.");
                else
                    return this._target;
            },
            set: function (boneData) {
                this._target = boneData;
            },
            enumerable: false,
            configurable: true
        });
        return class_52;
    }(ConstraintData));
    var PathConstraintData = (function (_super) {
        __extends(class_53, _super);
        function class_53(name) {
            var _this = _super.call(this, name, 0, false) || this;
            _this.bones = new Array();
            _this._target = null;
            _this.positionMode = 0;
            _this.spacingMode = 1;
            _this.rotateMode = 1;
            _this.offsetRotation = 0;
            _this.position = 0;
            _this.spacing = 0;
            _this.mixRotate = 0;
            _this.mixX = 0;
            _this.mixY = 0;
            return _this;
        }
        Object.defineProperty(class_53.prototype, "target", {
            get: function () {
                if (!this._target)
                    throw new Error("SlotData not set.");
                else
                    return this._target;
            },
            set: function (slotData) {
                this._target = slotData;
            },
            enumerable: false,
            configurable: true
        });
        return class_53;
    }(ConstraintData));
    var PositionMode = (function (PositionMode2) {
        PositionMode2[PositionMode2["Fixed"] = 0] = "Fixed";
        PositionMode2[PositionMode2["Percent"] = 1] = "Percent";
        return PositionMode2;
    })(PositionMode || {});
    var SpacingMode = (function (SpacingMode2) {
        SpacingMode2[SpacingMode2["Length"] = 0] = "Length";
        SpacingMode2[SpacingMode2["Fixed"] = 1] = "Fixed";
        SpacingMode2[SpacingMode2["Percent"] = 2] = "Percent";
        SpacingMode2[SpacingMode2["Proportional"] = 3] = "Proportional";
        return SpacingMode2;
    })(SpacingMode || {});
    var RotateMode = (function (RotateMode2) {
        RotateMode2[RotateMode2["Tangent"] = 0] = "Tangent";
        RotateMode2[RotateMode2["Chain"] = 1] = "Chain";
        RotateMode2[RotateMode2["ChainScale"] = 2] = "ChainScale";
        return RotateMode2;
    })(RotateMode || {});
    var PathConstraint = (_o = (function () {
            function _PathConstraint(data, skeleton) {
                this.position = 0;
                this.spacing = 0;
                this.mixRotate = 0;
                this.mixX = 0;
                this.mixY = 0;
                this.spaces = new Array();
                this.positions = new Array();
                this.world = new Array();
                this.curves = new Array();
                this.lengths = new Array();
                this.segments = new Array();
                this.active = false;
                if (!data)
                    throw new Error("data cannot be null.");
                if (!skeleton)
                    throw new Error("skeleton cannot be null.");
                this.data = data;
                this.bones = new Array();
                for (var i = 0, n = data.bones.length; i < n; i++) {
                    var bone = skeleton.findBone(data.bones[i].name);
                    if (!bone)
                        throw new Error("Couldn't find bone ".concat(data.bones[i].name, "."));
                    this.bones.push(bone);
                }
                var target = skeleton.findSlot(data.target.name);
                if (!target)
                    throw new Error("Couldn't find target bone ".concat(data.target.name));
                this.target = target;
                this.position = data.position;
                this.spacing = data.spacing;
                this.mixRotate = data.mixRotate;
                this.mixX = data.mixX;
                this.mixY = data.mixY;
            }
            _PathConstraint.prototype.isActive = function () {
                return this.active;
            };
            _PathConstraint.prototype.setToSetupPose = function () {
                var data = this.data;
                this.position = data.position;
                this.spacing = data.spacing;
                this.mixRotate = data.mixRotate;
                this.mixX = data.mixX;
                this.mixY = data.mixY;
            };
            _PathConstraint.prototype.update = function (physics) {
                var attachment = this.target.getAttachment();
                if (!(attachment instanceof PathAttachment))
                    return;
                var mixRotate = this.mixRotate, mixX = this.mixX, mixY = this.mixY;
                if (mixRotate == 0 && mixX == 0 && mixY == 0)
                    return;
                var data = this.data;
                var tangents = data.rotateMode == 0, scale = data.rotateMode == 2;
                var bones = this.bones;
                var boneCount = bones.length, spacesCount = tangents ? boneCount : boneCount + 1;
                var spaces = Utils.setArraySize(this.spaces, spacesCount), lengths = scale ? this.lengths = Utils.setArraySize(this.lengths, boneCount) : [];
                var spacing = this.spacing;
                switch (data.spacingMode) {
                    case 2:
                        if (scale) {
                            for (var i = 0, n = spacesCount - 1; i < n; i++) {
                                var bone = bones[i];
                                var setupLength = bone.data.length;
                                var x = setupLength * bone.a, y = setupLength * bone.c;
                                lengths[i] = Math.sqrt(x * x + y * y);
                            }
                        }
                        Utils.arrayFill(spaces, 1, spacesCount, spacing);
                        break;
                    case 3:
                        var sum = 0;
                        for (var i = 0, n = spacesCount - 1; i < n;) {
                            var bone = bones[i];
                            var setupLength = bone.data.length;
                            if (setupLength < _o.epsilon) {
                                if (scale)
                                    lengths[i] = 0;
                                spaces[++i] = spacing;
                            }
                            else {
                                var x = setupLength * bone.a, y = setupLength * bone.c;
                                var length_1 = Math.sqrt(x * x + y * y);
                                if (scale)
                                    lengths[i] = length_1;
                                spaces[++i] = length_1;
                                sum += length_1;
                            }
                        }
                        if (sum > 0) {
                            sum = spacesCount / sum * spacing;
                            for (var i = 1; i < spacesCount; i++)
                                spaces[i] *= sum;
                        }
                        break;
                    default:
                        var lengthSpacing = data.spacingMode == 0;
                        for (var i = 0, n = spacesCount - 1; i < n;) {
                            var bone = bones[i];
                            var setupLength = bone.data.length;
                            if (setupLength < _o.epsilon) {
                                if (scale)
                                    lengths[i] = 0;
                                spaces[++i] = spacing;
                            }
                            else {
                                var x = setupLength * bone.a, y = setupLength * bone.c;
                                var length_2 = Math.sqrt(x * x + y * y);
                                if (scale)
                                    lengths[i] = length_2;
                                spaces[++i] = (lengthSpacing ? setupLength + spacing : spacing) * length_2 / setupLength;
                            }
                        }
                }
                var positions = this.computeWorldPositions(attachment, spacesCount, tangents);
                var boneX = positions[0], boneY = positions[1], offsetRotation = data.offsetRotation;
                var tip = false;
                if (offsetRotation == 0)
                    tip = data.rotateMode == 1;
                else {
                    tip = false;
                    var p = this.target.bone;
                    offsetRotation *= p.a * p.d - p.b * p.c > 0 ? MathUtils.degRad : -MathUtils.degRad;
                }
                for (var i = 0, p = 3; i < boneCount; i++, p += 3) {
                    var bone = bones[i];
                    bone.worldX += (boneX - bone.worldX) * mixX;
                    bone.worldY += (boneY - bone.worldY) * mixY;
                    var x = positions[p], y = positions[p + 1], dx = x - boneX, dy = y - boneY;
                    if (scale) {
                        var length_3 = lengths[i];
                        if (length_3 != 0) {
                            var s = (Math.sqrt(dx * dx + dy * dy) / length_3 - 1) * mixRotate + 1;
                            bone.a *= s;
                            bone.c *= s;
                        }
                    }
                    boneX = x;
                    boneY = y;
                    if (mixRotate > 0) {
                        var a = bone.a, b = bone.b, c = bone.c, d = bone.d, r = 0, cos = 0, sin = 0;
                        if (tangents)
                            r = positions[p - 1];
                        else if (spaces[i + 1] == 0)
                            r = positions[p + 2];
                        else
                            r = Math.atan2(dy, dx);
                        r -= Math.atan2(c, a);
                        if (tip) {
                            cos = Math.cos(r);
                            sin = Math.sin(r);
                            var length_4 = bone.data.length;
                            boneX += (length_4 * (cos * a - sin * c) - dx) * mixRotate;
                            boneY += (length_4 * (sin * a + cos * c) - dy) * mixRotate;
                        }
                        else {
                            r += offsetRotation;
                        }
                        if (r > MathUtils.PI)
                            r -= MathUtils.PI2;
                        else if (r < -MathUtils.PI)
                            r += MathUtils.PI2;
                        r *= mixRotate;
                        cos = Math.cos(r);
                        sin = Math.sin(r);
                        bone.a = cos * a - sin * c;
                        bone.b = cos * b - sin * d;
                        bone.c = sin * a + cos * c;
                        bone.d = sin * b + cos * d;
                    }
                    bone.updateAppliedTransform();
                }
            };
            _PathConstraint.prototype.computeWorldPositions = function (path, spacesCount, tangents) {
                var target = this.target;
                var position = this.position;
                var spaces = this.spaces, out = Utils.setArraySize(this.positions, spacesCount * 3 + 2), world = this.world;
                var closed2 = path.closed;
                var verticesLength = path.worldVerticesLength, curveCount = verticesLength / 6, prevCurve = _o.NONE;
                if (!path.constantSpeed) {
                    var lengths = path.lengths;
                    curveCount -= closed2 ? 1 : 2;
                    var pathLength2 = lengths[curveCount];
                    if (this.data.positionMode == 1)
                        position *= pathLength2;
                    var multiplier2 = void 0;
                    switch (this.data.spacingMode) {
                        case 2:
                            multiplier2 = pathLength2;
                            break;
                        case 3:
                            multiplier2 = pathLength2 / spacesCount;
                            break;
                        default:
                            multiplier2 = 1;
                    }
                    world = Utils.setArraySize(this.world, 8);
                    for (var i = 0, o = 0, curve = 0; i < spacesCount; i++, o += 3) {
                        var space = spaces[i] * multiplier2;
                        position += space;
                        var p = position;
                        if (closed2) {
                            p %= pathLength2;
                            if (p < 0)
                                p += pathLength2;
                            curve = 0;
                        }
                        else if (p < 0) {
                            if (prevCurve != _o.BEFORE) {
                                prevCurve = _o.BEFORE;
                                path.computeWorldVertices(target, 2, 4, world, 0, 2);
                            }
                            this.addBeforePosition(p, world, 0, out, o);
                            continue;
                        }
                        else if (p > pathLength2) {
                            if (prevCurve != _o.AFTER) {
                                prevCurve = _o.AFTER;
                                path.computeWorldVertices(target, verticesLength - 6, 4, world, 0, 2);
                            }
                            this.addAfterPosition(p - pathLength2, world, 0, out, o);
                            continue;
                        }
                        for (;; curve++) {
                            var length_5 = lengths[curve];
                            if (p > length_5)
                                continue;
                            if (curve == 0)
                                p /= length_5;
                            else {
                                var prev = lengths[curve - 1];
                                p = (p - prev) / (length_5 - prev);
                            }
                            break;
                        }
                        if (curve != prevCurve) {
                            prevCurve = curve;
                            if (closed2 && curve == curveCount) {
                                path.computeWorldVertices(target, verticesLength - 4, 4, world, 0, 2);
                                path.computeWorldVertices(target, 0, 4, world, 4, 2);
                            }
                            else
                                path.computeWorldVertices(target, curve * 6 + 2, 8, world, 0, 2);
                        }
                        this.addCurvePosition(p, world[0], world[1], world[2], world[3], world[4], world[5], world[6], world[7], out, o, tangents || i > 0 && space == 0);
                    }
                    return out;
                }
                if (closed2) {
                    verticesLength += 2;
                    world = Utils.setArraySize(this.world, verticesLength);
                    path.computeWorldVertices(target, 2, verticesLength - 4, world, 0, 2);
                    path.computeWorldVertices(target, 0, 2, world, verticesLength - 4, 2);
                    world[verticesLength - 2] = world[0];
                    world[verticesLength - 1] = world[1];
                }
                else {
                    curveCount--;
                    verticesLength -= 4;
                    world = Utils.setArraySize(this.world, verticesLength);
                    path.computeWorldVertices(target, 2, verticesLength, world, 0, 2);
                }
                var curves = Utils.setArraySize(this.curves, curveCount);
                var pathLength = 0;
                var x1 = world[0], y1 = world[1], cx1 = 0, cy1 = 0, cx2 = 0, cy2 = 0, x2 = 0, y2 = 0;
                var tmpx = 0, tmpy = 0, dddfx = 0, dddfy = 0, ddfx = 0, ddfy = 0, dfx = 0, dfy = 0;
                for (var i = 0, w = 2; i < curveCount; i++, w += 6) {
                    cx1 = world[w];
                    cy1 = world[w + 1];
                    cx2 = world[w + 2];
                    cy2 = world[w + 3];
                    x2 = world[w + 4];
                    y2 = world[w + 5];
                    tmpx = (x1 - cx1 * 2 + cx2) * 0.1875;
                    tmpy = (y1 - cy1 * 2 + cy2) * 0.1875;
                    dddfx = ((cx1 - cx2) * 3 - x1 + x2) * 0.09375;
                    dddfy = ((cy1 - cy2) * 3 - y1 + y2) * 0.09375;
                    ddfx = tmpx * 2 + dddfx;
                    ddfy = tmpy * 2 + dddfy;
                    dfx = (cx1 - x1) * 0.75 + tmpx + dddfx * 0.16666667;
                    dfy = (cy1 - y1) * 0.75 + tmpy + dddfy * 0.16666667;
                    pathLength += Math.sqrt(dfx * dfx + dfy * dfy);
                    dfx += ddfx;
                    dfy += ddfy;
                    ddfx += dddfx;
                    ddfy += dddfy;
                    pathLength += Math.sqrt(dfx * dfx + dfy * dfy);
                    dfx += ddfx;
                    dfy += ddfy;
                    pathLength += Math.sqrt(dfx * dfx + dfy * dfy);
                    dfx += ddfx + dddfx;
                    dfy += ddfy + dddfy;
                    pathLength += Math.sqrt(dfx * dfx + dfy * dfy);
                    curves[i] = pathLength;
                    x1 = x2;
                    y1 = y2;
                }
                if (this.data.positionMode == 1)
                    position *= pathLength;
                var multiplier;
                switch (this.data.spacingMode) {
                    case 2:
                        multiplier = pathLength;
                        break;
                    case 3:
                        multiplier = pathLength / spacesCount;
                        break;
                    default:
                        multiplier = 1;
                }
                var segments = this.segments;
                var curveLength = 0;
                for (var i = 0, o = 0, curve = 0, segment = 0; i < spacesCount; i++, o += 3) {
                    var space = spaces[i] * multiplier;
                    position += space;
                    var p = position;
                    if (closed2) {
                        p %= pathLength;
                        if (p < 0)
                            p += pathLength;
                        curve = 0;
                    }
                    else if (p < 0) {
                        this.addBeforePosition(p, world, 0, out, o);
                        continue;
                    }
                    else if (p > pathLength) {
                        this.addAfterPosition(p - pathLength, world, verticesLength - 4, out, o);
                        continue;
                    }
                    for (;; curve++) {
                        var length_6 = curves[curve];
                        if (p > length_6)
                            continue;
                        if (curve == 0)
                            p /= length_6;
                        else {
                            var prev = curves[curve - 1];
                            p = (p - prev) / (length_6 - prev);
                        }
                        break;
                    }
                    if (curve != prevCurve) {
                        prevCurve = curve;
                        var ii = curve * 6;
                        x1 = world[ii];
                        y1 = world[ii + 1];
                        cx1 = world[ii + 2];
                        cy1 = world[ii + 3];
                        cx2 = world[ii + 4];
                        cy2 = world[ii + 5];
                        x2 = world[ii + 6];
                        y2 = world[ii + 7];
                        tmpx = (x1 - cx1 * 2 + cx2) * 0.03;
                        tmpy = (y1 - cy1 * 2 + cy2) * 0.03;
                        dddfx = ((cx1 - cx2) * 3 - x1 + x2) * 6e-3;
                        dddfy = ((cy1 - cy2) * 3 - y1 + y2) * 6e-3;
                        ddfx = tmpx * 2 + dddfx;
                        ddfy = tmpy * 2 + dddfy;
                        dfx = (cx1 - x1) * 0.3 + tmpx + dddfx * 0.16666667;
                        dfy = (cy1 - y1) * 0.3 + tmpy + dddfy * 0.16666667;
                        curveLength = Math.sqrt(dfx * dfx + dfy * dfy);
                        segments[0] = curveLength;
                        for (ii = 1; ii < 8; ii++) {
                            dfx += ddfx;
                            dfy += ddfy;
                            ddfx += dddfx;
                            ddfy += dddfy;
                            curveLength += Math.sqrt(dfx * dfx + dfy * dfy);
                            segments[ii] = curveLength;
                        }
                        dfx += ddfx;
                        dfy += ddfy;
                        curveLength += Math.sqrt(dfx * dfx + dfy * dfy);
                        segments[8] = curveLength;
                        dfx += ddfx + dddfx;
                        dfy += ddfy + dddfy;
                        curveLength += Math.sqrt(dfx * dfx + dfy * dfy);
                        segments[9] = curveLength;
                        segment = 0;
                    }
                    p *= curveLength;
                    for (;; segment++) {
                        var length_7 = segments[segment];
                        if (p > length_7)
                            continue;
                        if (segment == 0)
                            p /= length_7;
                        else {
                            var prev = segments[segment - 1];
                            p = segment + (p - prev) / (length_7 - prev);
                        }
                        break;
                    }
                    this.addCurvePosition(p * 0.1, x1, y1, cx1, cy1, cx2, cy2, x2, y2, out, o, tangents || i > 0 && space == 0);
                }
                return out;
            };
            _PathConstraint.prototype.addBeforePosition = function (p, temp, i, out, o) {
                var x1 = temp[i], y1 = temp[i + 1], dx = temp[i + 2] - x1, dy = temp[i + 3] - y1, r = Math.atan2(dy, dx);
                out[o] = x1 + p * Math.cos(r);
                out[o + 1] = y1 + p * Math.sin(r);
                out[o + 2] = r;
            };
            _PathConstraint.prototype.addAfterPosition = function (p, temp, i, out, o) {
                var x1 = temp[i + 2], y1 = temp[i + 3], dx = x1 - temp[i], dy = y1 - temp[i + 1], r = Math.atan2(dy, dx);
                out[o] = x1 + p * Math.cos(r);
                out[o + 1] = y1 + p * Math.sin(r);
                out[o + 2] = r;
            };
            _PathConstraint.prototype.addCurvePosition = function (p, x1, y1, cx1, cy1, cx2, cy2, x2, y2, out, o, tangents) {
                if (p == 0 || isNaN(p)) {
                    out[o] = x1;
                    out[o + 1] = y1;
                    out[o + 2] = Math.atan2(cy1 - y1, cx1 - x1);
                    return;
                }
                var tt = p * p, ttt = tt * p, u = 1 - p, uu = u * u, uuu = uu * u;
                var ut = u * p, ut3 = ut * 3, uut3 = u * ut3, utt3 = ut3 * p;
                var x = x1 * uuu + cx1 * uut3 + cx2 * utt3 + x2 * ttt, y = y1 * uuu + cy1 * uut3 + cy2 * utt3 + y2 * ttt;
                out[o] = x;
                out[o + 1] = y;
                if (tangents) {
                    if (p < 1e-3)
                        out[o + 2] = Math.atan2(cy1 - y1, cx1 - x1);
                    else
                        out[o + 2] = Math.atan2(y - (y1 * uu + cy1 * ut * 2 + cy2 * tt), x - (x1 * uu + cx1 * ut * 2 + cx2 * tt));
                }
            };
            return _PathConstraint;
        }()),
        _o.NONE = -1,
        _o.BEFORE = -2,
        _o.AFTER = -3,
        _o.epsilon = 1e-5,
        _o);
    var PhysicsConstraint = (function () {
        function class_54(data, skeleton) {
            this._bone = null;
            this.inertia = 0;
            this.strength = 0;
            this.damping = 0;
            this.massInverse = 0;
            this.wind = 0;
            this.gravity = 0;
            this.mix = 0;
            this._reset = true;
            this.ux = 0;
            this.uy = 0;
            this.cx = 0;
            this.cy = 0;
            this.tx = 0;
            this.ty = 0;
            this.xOffset = 0;
            this.xVelocity = 0;
            this.yOffset = 0;
            this.yVelocity = 0;
            this.rotateOffset = 0;
            this.rotateVelocity = 0;
            this.scaleOffset = 0;
            this.scaleVelocity = 0;
            this.active = false;
            this.remaining = 0;
            this.lastTime = 0;
            this.data = data;
            this.skeleton = skeleton;
            this.bone = skeleton.bones[data.bone.index];
            this.inertia = data.inertia;
            this.strength = data.strength;
            this.damping = data.damping;
            this.massInverse = data.massInverse;
            this.wind = data.wind;
            this.gravity = data.gravity;
            this.mix = data.mix;
        }
        Object.defineProperty(class_54.prototype, "bone", {
            get: function () {
                if (!this._bone)
                    throw new Error("Bone not set.");
                else
                    return this._bone;
            },
            set: function (bone) {
                this._bone = bone;
            },
            enumerable: false,
            configurable: true
        });
        class_54.prototype.reset = function () {
            this.remaining = 0;
            this.lastTime = this.skeleton.time;
            this._reset = true;
            this.xOffset = 0;
            this.xVelocity = 0;
            this.yOffset = 0;
            this.yVelocity = 0;
            this.rotateOffset = 0;
            this.rotateVelocity = 0;
            this.scaleOffset = 0;
            this.scaleVelocity = 0;
        };
        class_54.prototype.setToSetupPose = function () {
            var data = this.data;
            this.inertia = data.inertia;
            this.strength = data.strength;
            this.damping = data.damping;
            this.massInverse = data.massInverse;
            this.wind = data.wind;
            this.gravity = data.gravity;
            this.mix = data.mix;
        };
        class_54.prototype.isActive = function () {
            return this.active;
        };
        class_54.prototype.update = function (physics) {
            var mix = this.mix;
            if (mix == 0)
                return;
            var x = this.data.x > 0, y = this.data.y > 0, rotateOrShearX = this.data.rotate > 0 || this.data.shearX > 0, scaleX = this.data.scaleX > 0;
            var bone = this.bone;
            var l = bone.data.length;
            switch (physics) {
                case 0:
                    return;
                case 1:
                    this.reset();
                case 2:
                    var skeleton = this.skeleton;
                    var delta = Math.max(this.skeleton.time - this.lastTime, 0);
                    this.remaining += delta;
                    this.lastTime = skeleton.time;
                    var bx = bone.worldX, by = bone.worldY;
                    if (this._reset) {
                        this._reset = false;
                        this.ux = bx;
                        this.uy = by;
                    }
                    else {
                        var a = this.remaining, i = this.inertia, t = this.data.step, f = this.skeleton.data.referenceScale, d = -1;
                        var qx = this.data.limit * delta, qy = qx * Math.abs(skeleton.scaleY);
                        qx *= Math.abs(skeleton.scaleX);
                        if (x || y) {
                            if (x) {
                                var u = (this.ux - bx) * i;
                                this.xOffset += u > qx ? qx : u < -qx ? -qx : u;
                                this.ux = bx;
                            }
                            if (y) {
                                var u = (this.uy - by) * i;
                                this.yOffset += u > qy ? qy : u < -qy ? -qy : u;
                                this.uy = by;
                            }
                            if (a >= t) {
                                d = Math.pow(this.damping, 60 * t);
                                var m = this.massInverse * t, e = this.strength, w = this.wind * f * skeleton.scaleX, g = this.gravity * f * skeleton.scaleY;
                                do {
                                    if (x) {
                                        this.xVelocity += (w - this.xOffset * e) * m;
                                        this.xOffset += this.xVelocity * t;
                                        this.xVelocity *= d;
                                    }
                                    if (y) {
                                        this.yVelocity -= (g + this.yOffset * e) * m;
                                        this.yOffset += this.yVelocity * t;
                                        this.yVelocity *= d;
                                    }
                                    a -= t;
                                } while (a >= t);
                            }
                            if (x)
                                bone.worldX += this.xOffset * mix * this.data.x;
                            if (y)
                                bone.worldY += this.yOffset * mix * this.data.y;
                        }
                        if (rotateOrShearX || scaleX) {
                            var ca = Math.atan2(bone.c, bone.a), c = 0, s = 0, mr = 0;
                            var dx = this.cx - bone.worldX, dy = this.cy - bone.worldY;
                            if (dx > qx)
                                dx = qx;
                            else if (dx < -qx)
                                dx = -qx;
                            if (dy > qy)
                                dy = qy;
                            else if (dy < -qy)
                                dy = -qy;
                            if (rotateOrShearX) {
                                mr = (this.data.rotate + this.data.shearX) * mix;
                                var r = Math.atan2(dy + this.ty, dx + this.tx) - ca - this.rotateOffset * mr;
                                this.rotateOffset += (r - Math.ceil(r * MathUtils.invPI2 - 0.5) * MathUtils.PI2) * i;
                                r = this.rotateOffset * mr + ca;
                                c = Math.cos(r);
                                s = Math.sin(r);
                                if (scaleX) {
                                    r = l * bone.getWorldScaleX();
                                    if (r > 0)
                                        this.scaleOffset += (dx * c + dy * s) * i / r;
                                }
                            }
                            else {
                                c = Math.cos(ca);
                                s = Math.sin(ca);
                                var r = l * bone.getWorldScaleX();
                                if (r > 0)
                                    this.scaleOffset += (dx * c + dy * s) * i / r;
                            }
                            a = this.remaining;
                            if (a >= t) {
                                if (d == -1)
                                    d = Math.pow(this.damping, 60 * t);
                                var m = this.massInverse * t, e = this.strength, w = this.wind, g = Skeleton.yDown ? -this.gravity : this.gravity, h = l / f;
                                while (true) {
                                    a -= t;
                                    if (scaleX) {
                                        this.scaleVelocity += (w * c - g * s - this.scaleOffset * e) * m;
                                        this.scaleOffset += this.scaleVelocity * t;
                                        this.scaleVelocity *= d;
                                    }
                                    if (rotateOrShearX) {
                                        this.rotateVelocity -= ((w * s + g * c) * h + this.rotateOffset * e) * m;
                                        this.rotateOffset += this.rotateVelocity * t;
                                        this.rotateVelocity *= d;
                                        if (a < t)
                                            break;
                                        var r = this.rotateOffset * mr + ca;
                                        c = Math.cos(r);
                                        s = Math.sin(r);
                                    }
                                    else if (a < t)
                                        break;
                                }
                            }
                        }
                        this.remaining = a;
                    }
                    this.cx = bone.worldX;
                    this.cy = bone.worldY;
                    break;
                case 3:
                    if (x)
                        bone.worldX += this.xOffset * mix * this.data.x;
                    if (y)
                        bone.worldY += this.yOffset * mix * this.data.y;
            }
            if (rotateOrShearX) {
                var o = this.rotateOffset * mix, s = 0, c = 0, a = 0;
                if (this.data.shearX > 0) {
                    var r = 0;
                    if (this.data.rotate > 0) {
                        r = o * this.data.rotate;
                        s = Math.sin(r);
                        c = Math.cos(r);
                        a = bone.b;
                        bone.b = c * a - s * bone.d;
                        bone.d = s * a + c * bone.d;
                    }
                    r += o * this.data.shearX;
                    s = Math.sin(r);
                    c = Math.cos(r);
                    a = bone.a;
                    bone.a = c * a - s * bone.c;
                    bone.c = s * a + c * bone.c;
                }
                else {
                    o *= this.data.rotate;
                    s = Math.sin(o);
                    c = Math.cos(o);
                    a = bone.a;
                    bone.a = c * a - s * bone.c;
                    bone.c = s * a + c * bone.c;
                    a = bone.b;
                    bone.b = c * a - s * bone.d;
                    bone.d = s * a + c * bone.d;
                }
            }
            if (scaleX) {
                var s = 1 + this.scaleOffset * mix * this.data.scaleX;
                bone.a *= s;
                bone.c *= s;
            }
            if (physics != 3) {
                this.tx = l * bone.a;
                this.ty = l * bone.c;
            }
            bone.updateAppliedTransform();
        };
        class_54.prototype.translate = function (x, y) {
            this.ux -= x;
            this.uy -= y;
            this.cx -= x;
            this.cy -= y;
        };
        class_54.prototype.rotate = function (x, y, degrees) {
            var r = degrees * MathUtils.degRad, cos = Math.cos(r), sin = Math.sin(r);
            var dx = this.cx - x, dy = this.cy - y;
            this.translate(dx * cos - dy * sin - dx, dx * sin + dy * cos - dy);
        };
        return class_54;
    }());
    var Slot = (function () {
        function class_55(data, bone) {
            this.darkColor = null;
            this.attachment = null;
            this.attachmentState = 0;
            this.sequenceIndex = -1;
            this.deform = new Array();
            if (!data)
                throw new Error("data cannot be null.");
            if (!bone)
                throw new Error("bone cannot be null.");
            this.data = data;
            this.bone = bone;
            this.color = new Color();
            this.darkColor = !data.darkColor ? null : new Color();
            this.setToSetupPose();
        }
        class_55.prototype.getSkeleton = function () {
            return this.bone.skeleton;
        };
        class_55.prototype.getAttachment = function () {
            return this.attachment;
        };
        class_55.prototype.setAttachment = function (attachment) {
            if (this.attachment == attachment)
                return;
            if (!(attachment instanceof VertexAttachment) || !(this.attachment instanceof VertexAttachment) || attachment.timelineAttachment != this.attachment.timelineAttachment) {
                this.deform.length = 0;
            }
            this.attachment = attachment;
            this.sequenceIndex = -1;
        };
        class_55.prototype.setToSetupPose = function () {
            this.color.setFromColor(this.data.color);
            if (this.darkColor)
                this.darkColor.setFromColor(this.data.darkColor);
            if (!this.data.attachmentName)
                this.attachment = null;
            else {
                this.attachment = null;
                this.setAttachment(this.bone.skeleton.getAttachment(this.data.index, this.data.attachmentName));
            }
        };
        return class_55;
    }());
    var TransformConstraint = (function () {
        function class_56(data, skeleton) {
            this.mixRotate = 0;
            this.mixX = 0;
            this.mixY = 0;
            this.mixScaleX = 0;
            this.mixScaleY = 0;
            this.mixShearY = 0;
            this.temp = new Vector2();
            this.active = false;
            if (!data)
                throw new Error("data cannot be null.");
            if (!skeleton)
                throw new Error("skeleton cannot be null.");
            this.data = data;
            this.bones = new Array();
            for (var i = 0; i < data.bones.length; i++) {
                var bone = skeleton.findBone(data.bones[i].name);
                if (!bone)
                    throw new Error("Couldn't find bone ".concat(data.bones[i].name, "."));
                this.bones.push(bone);
            }
            var target = skeleton.findBone(data.target.name);
            if (!target)
                throw new Error("Couldn't find target bone ".concat(data.target.name, "."));
            this.target = target;
            this.mixRotate = data.mixRotate;
            this.mixX = data.mixX;
            this.mixY = data.mixY;
            this.mixScaleX = data.mixScaleX;
            this.mixScaleY = data.mixScaleY;
            this.mixShearY = data.mixShearY;
        }
        class_56.prototype.isActive = function () {
            return this.active;
        };
        class_56.prototype.setToSetupPose = function () {
            var data = this.data;
            this.mixRotate = data.mixRotate;
            this.mixX = data.mixX;
            this.mixY = data.mixY;
            this.mixScaleX = data.mixScaleX;
            this.mixScaleY = data.mixScaleY;
            this.mixShearY = data.mixShearY;
        };
        class_56.prototype.update = function (physics) {
            if (this.mixRotate == 0 && this.mixX == 0 && this.mixY == 0 && this.mixScaleX == 0 && this.mixScaleY == 0 && this.mixShearY == 0)
                return;
            if (this.data.local) {
                if (this.data.relative)
                    this.applyRelativeLocal();
                else
                    this.applyAbsoluteLocal();
            }
            else {
                if (this.data.relative)
                    this.applyRelativeWorld();
                else
                    this.applyAbsoluteWorld();
            }
        };
        class_56.prototype.applyAbsoluteWorld = function () {
            var mixRotate = this.mixRotate, mixX = this.mixX, mixY = this.mixY, mixScaleX = this.mixScaleX, mixScaleY = this.mixScaleY, mixShearY = this.mixShearY;
            var translate = mixX != 0 || mixY != 0;
            var target = this.target;
            var ta = target.a, tb = target.b, tc = target.c, td = target.d;
            var degRadReflect = ta * td - tb * tc > 0 ? MathUtils.degRad : -MathUtils.degRad;
            var offsetRotation = this.data.offsetRotation * degRadReflect;
            var offsetShearY = this.data.offsetShearY * degRadReflect;
            var bones = this.bones;
            for (var i = 0, n = bones.length; i < n; i++) {
                var bone = bones[i];
                if (mixRotate != 0) {
                    var a = bone.a, b = bone.b, c = bone.c, d = bone.d;
                    var r = Math.atan2(tc, ta) - Math.atan2(c, a) + offsetRotation;
                    if (r > MathUtils.PI)
                        r -= MathUtils.PI2;
                    else if (r < -MathUtils.PI)
                        r += MathUtils.PI2;
                    r *= mixRotate;
                    var cos = Math.cos(r), sin = Math.sin(r);
                    bone.a = cos * a - sin * c;
                    bone.b = cos * b - sin * d;
                    bone.c = sin * a + cos * c;
                    bone.d = sin * b + cos * d;
                }
                if (translate) {
                    var temp = this.temp;
                    target.localToWorld(temp.set(this.data.offsetX, this.data.offsetY));
                    bone.worldX += (temp.x - bone.worldX) * mixX;
                    bone.worldY += (temp.y - bone.worldY) * mixY;
                }
                if (mixScaleX != 0) {
                    var s = Math.sqrt(bone.a * bone.a + bone.c * bone.c);
                    if (s != 0)
                        s = (s + (Math.sqrt(ta * ta + tc * tc) - s + this.data.offsetScaleX) * mixScaleX) / s;
                    bone.a *= s;
                    bone.c *= s;
                }
                if (mixScaleY != 0) {
                    var s = Math.sqrt(bone.b * bone.b + bone.d * bone.d);
                    if (s != 0)
                        s = (s + (Math.sqrt(tb * tb + td * td) - s + this.data.offsetScaleY) * mixScaleY) / s;
                    bone.b *= s;
                    bone.d *= s;
                }
                if (mixShearY > 0) {
                    var b = bone.b, d = bone.d;
                    var by = Math.atan2(d, b);
                    var r = Math.atan2(td, tb) - Math.atan2(tc, ta) - (by - Math.atan2(bone.c, bone.a));
                    if (r > MathUtils.PI)
                        r -= MathUtils.PI2;
                    else if (r < -MathUtils.PI)
                        r += MathUtils.PI2;
                    r = by + (r + offsetShearY) * mixShearY;
                    var s = Math.sqrt(b * b + d * d);
                    bone.b = Math.cos(r) * s;
                    bone.d = Math.sin(r) * s;
                }
                bone.updateAppliedTransform();
            }
        };
        class_56.prototype.applyRelativeWorld = function () {
            var mixRotate = this.mixRotate, mixX = this.mixX, mixY = this.mixY, mixScaleX = this.mixScaleX, mixScaleY = this.mixScaleY, mixShearY = this.mixShearY;
            var translate = mixX != 0 || mixY != 0;
            var target = this.target;
            var ta = target.a, tb = target.b, tc = target.c, td = target.d;
            var degRadReflect = ta * td - tb * tc > 0 ? MathUtils.degRad : -MathUtils.degRad;
            var offsetRotation = this.data.offsetRotation * degRadReflect, offsetShearY = this.data.offsetShearY * degRadReflect;
            var bones = this.bones;
            for (var i = 0, n = bones.length; i < n; i++) {
                var bone = bones[i];
                if (mixRotate != 0) {
                    var a = bone.a, b = bone.b, c = bone.c, d = bone.d;
                    var r = Math.atan2(tc, ta) + offsetRotation;
                    if (r > MathUtils.PI)
                        r -= MathUtils.PI2;
                    else if (r < -MathUtils.PI)
                        r += MathUtils.PI2;
                    r *= mixRotate;
                    var cos = Math.cos(r), sin = Math.sin(r);
                    bone.a = cos * a - sin * c;
                    bone.b = cos * b - sin * d;
                    bone.c = sin * a + cos * c;
                    bone.d = sin * b + cos * d;
                }
                if (translate) {
                    var temp = this.temp;
                    target.localToWorld(temp.set(this.data.offsetX, this.data.offsetY));
                    bone.worldX += temp.x * mixX;
                    bone.worldY += temp.y * mixY;
                }
                if (mixScaleX != 0) {
                    var s = (Math.sqrt(ta * ta + tc * tc) - 1 + this.data.offsetScaleX) * mixScaleX + 1;
                    bone.a *= s;
                    bone.c *= s;
                }
                if (mixScaleY != 0) {
                    var s = (Math.sqrt(tb * tb + td * td) - 1 + this.data.offsetScaleY) * mixScaleY + 1;
                    bone.b *= s;
                    bone.d *= s;
                }
                if (mixShearY > 0) {
                    var r = Math.atan2(td, tb) - Math.atan2(tc, ta);
                    if (r > MathUtils.PI)
                        r -= MathUtils.PI2;
                    else if (r < -MathUtils.PI)
                        r += MathUtils.PI2;
                    var b = bone.b, d = bone.d;
                    r = Math.atan2(d, b) + (r - MathUtils.PI / 2 + offsetShearY) * mixShearY;
                    var s = Math.sqrt(b * b + d * d);
                    bone.b = Math.cos(r) * s;
                    bone.d = Math.sin(r) * s;
                }
                bone.updateAppliedTransform();
            }
        };
        class_56.prototype.applyAbsoluteLocal = function () {
            var mixRotate = this.mixRotate, mixX = this.mixX, mixY = this.mixY, mixScaleX = this.mixScaleX, mixScaleY = this.mixScaleY, mixShearY = this.mixShearY;
            var target = this.target;
            var bones = this.bones;
            for (var i = 0, n = bones.length; i < n; i++) {
                var bone = bones[i];
                var rotation = bone.arotation;
                if (mixRotate != 0)
                    rotation += (target.arotation - rotation + this.data.offsetRotation) * mixRotate;
                var x = bone.ax, y = bone.ay;
                x += (target.ax - x + this.data.offsetX) * mixX;
                y += (target.ay - y + this.data.offsetY) * mixY;
                var scaleX = bone.ascaleX, scaleY = bone.ascaleY;
                if (mixScaleX != 0 && scaleX != 0)
                    scaleX = (scaleX + (target.ascaleX - scaleX + this.data.offsetScaleX) * mixScaleX) / scaleX;
                if (mixScaleY != 0 && scaleY != 0)
                    scaleY = (scaleY + (target.ascaleY - scaleY + this.data.offsetScaleY) * mixScaleY) / scaleY;
                var shearY = bone.ashearY;
                if (mixShearY != 0)
                    shearY += (target.ashearY - shearY + this.data.offsetShearY) * mixShearY;
                bone.updateWorldTransformWith(x, y, rotation, scaleX, scaleY, bone.ashearX, shearY);
            }
        };
        class_56.prototype.applyRelativeLocal = function () {
            var mixRotate = this.mixRotate, mixX = this.mixX, mixY = this.mixY, mixScaleX = this.mixScaleX, mixScaleY = this.mixScaleY, mixShearY = this.mixShearY;
            var target = this.target;
            var bones = this.bones;
            for (var i = 0, n = bones.length; i < n; i++) {
                var bone = bones[i];
                var rotation = bone.arotation + (target.arotation + this.data.offsetRotation) * mixRotate;
                var x = bone.ax + (target.ax + this.data.offsetX) * mixX;
                var y = bone.ay + (target.ay + this.data.offsetY) * mixY;
                var scaleX = bone.ascaleX * ((target.ascaleX - 1 + this.data.offsetScaleX) * mixScaleX + 1);
                var scaleY = bone.ascaleY * ((target.ascaleY - 1 + this.data.offsetScaleY) * mixScaleY + 1);
                var shearY = bone.ashearY + (target.ashearY + this.data.offsetShearY) * mixShearY;
                bone.updateWorldTransformWith(x, y, rotation, scaleX, scaleY, bone.ashearX, shearY);
            }
        };
        return class_56;
    }());
    var Skeleton = (_p = (function () {
            function _Skeleton(data) {
                this._updateCache = new Array();
                this.skin = null;
                this.scaleX = 1;
                this._scaleY = 1;
                this.x = 0;
                this.y = 0;
                this.time = 0;
                if (!data)
                    throw new Error("data cannot be null.");
                this.data = data;
                this.bones = new Array();
                for (var i = 0; i < data.bones.length; i++) {
                    var boneData = data.bones[i];
                    var bone = void 0;
                    if (!boneData.parent)
                        bone = new Bone(boneData, this, null);
                    else {
                        var parent_1 = this.bones[boneData.parent.index];
                        bone = new Bone(boneData, this, parent_1);
                        parent_1.children.push(bone);
                    }
                    this.bones.push(bone);
                }
                this.slots = new Array();
                this.drawOrder = new Array();
                for (var i = 0; i < data.slots.length; i++) {
                    var slotData = data.slots[i];
                    var bone = this.bones[slotData.boneData.index];
                    var slot = new Slot(slotData, bone);
                    this.slots.push(slot);
                    this.drawOrder.push(slot);
                }
                this.ikConstraints = new Array();
                for (var i = 0; i < data.ikConstraints.length; i++) {
                    var ikConstraintData = data.ikConstraints[i];
                    this.ikConstraints.push(new IkConstraint(ikConstraintData, this));
                }
                this.transformConstraints = new Array();
                for (var i = 0; i < data.transformConstraints.length; i++) {
                    var transformConstraintData = data.transformConstraints[i];
                    this.transformConstraints.push(new TransformConstraint(transformConstraintData, this));
                }
                this.pathConstraints = new Array();
                for (var i = 0; i < data.pathConstraints.length; i++) {
                    var pathConstraintData = data.pathConstraints[i];
                    this.pathConstraints.push(new PathConstraint(pathConstraintData, this));
                }
                this.physicsConstraints = new Array();
                for (var i = 0; i < data.physicsConstraints.length; i++) {
                    var physicsConstraintData = data.physicsConstraints[i];
                    this.physicsConstraints.push(new PhysicsConstraint(physicsConstraintData, this));
                }
                this.color = new Color(1, 1, 1, 1);
                this.updateCache();
            }
            Object.defineProperty(_Skeleton.prototype, "scaleY", {
                get: function () {
                    return _p.yDown ? -this._scaleY : this._scaleY;
                },
                set: function (scaleY) {
                    this._scaleY = scaleY;
                },
                enumerable: false,
                configurable: true
            });
            _Skeleton.prototype.updateCache = function () {
                var updateCache = this._updateCache;
                updateCache.length = 0;
                var bones = this.bones;
                for (var i = 0, n = bones.length; i < n; i++) {
                    var bone = bones[i];
                    bone.sorted = bone.data.skinRequired;
                    bone.active = !bone.sorted;
                }
                if (this.skin) {
                    var skinBones = this.skin.bones;
                    for (var i = 0, n = this.skin.bones.length; i < n; i++) {
                        var bone = this.bones[skinBones[i].index];
                        do {
                            bone.sorted = false;
                            bone.active = true;
                            bone = bone.parent;
                        } while (bone);
                    }
                }
                var ikConstraints = this.ikConstraints;
                var transformConstraints = this.transformConstraints;
                var pathConstraints = this.pathConstraints;
                var physicsConstraints = this.physicsConstraints;
                var ikCount = ikConstraints.length, transformCount = transformConstraints.length, pathCount = pathConstraints.length, physicsCount = this.physicsConstraints.length;
                var constraintCount = ikCount + transformCount + pathCount + physicsCount;
                outer: for (var i = 0; i < constraintCount; i++) {
                    for (var ii = 0; ii < ikCount; ii++) {
                        var constraint = ikConstraints[ii];
                        if (constraint.data.order == i) {
                            this.sortIkConstraint(constraint);
                            continue outer;
                        }
                    }
                    for (var ii = 0; ii < transformCount; ii++) {
                        var constraint = transformConstraints[ii];
                        if (constraint.data.order == i) {
                            this.sortTransformConstraint(constraint);
                            continue outer;
                        }
                    }
                    for (var ii = 0; ii < pathCount; ii++) {
                        var constraint = pathConstraints[ii];
                        if (constraint.data.order == i) {
                            this.sortPathConstraint(constraint);
                            continue outer;
                        }
                    }
                    for (var ii = 0; ii < physicsCount; ii++) {
                        var constraint = physicsConstraints[ii];
                        if (constraint.data.order == i) {
                            this.sortPhysicsConstraint(constraint);
                            continue outer;
                        }
                    }
                }
                for (var i = 0, n = bones.length; i < n; i++)
                    this.sortBone(bones[i]);
            };
            _Skeleton.prototype.sortIkConstraint = function (constraint) {
                constraint.active = constraint.target.isActive() && (!constraint.data.skinRequired || this.skin && Utils.contains(this.skin.constraints, constraint.data, true));
                if (!constraint.active)
                    return;
                var target = constraint.target;
                this.sortBone(target);
                var constrained = constraint.bones;
                var parent = constrained[0];
                this.sortBone(parent);
                if (constrained.length == 1) {
                    this._updateCache.push(constraint);
                    this.sortReset(parent.children);
                }
                else {
                    var child = constrained[constrained.length - 1];
                    this.sortBone(child);
                    this._updateCache.push(constraint);
                    this.sortReset(parent.children);
                    child.sorted = true;
                }
            };
            _Skeleton.prototype.sortPathConstraint = function (constraint) {
                constraint.active = constraint.target.bone.isActive() && (!constraint.data.skinRequired || this.skin && Utils.contains(this.skin.constraints, constraint.data, true));
                if (!constraint.active)
                    return;
                var slot = constraint.target;
                var slotIndex = slot.data.index;
                var slotBone = slot.bone;
                if (this.skin)
                    this.sortPathConstraintAttachment(this.skin, slotIndex, slotBone);
                if (this.data.defaultSkin && this.data.defaultSkin != this.skin)
                    this.sortPathConstraintAttachment(this.data.defaultSkin, slotIndex, slotBone);
                for (var i = 0, n = this.data.skins.length; i < n; i++)
                    this.sortPathConstraintAttachment(this.data.skins[i], slotIndex, slotBone);
                var attachment = slot.getAttachment();
                if (attachment instanceof PathAttachment)
                    this.sortPathConstraintAttachmentWith(attachment, slotBone);
                var constrained = constraint.bones;
                var boneCount = constrained.length;
                for (var i = 0; i < boneCount; i++)
                    this.sortBone(constrained[i]);
                this._updateCache.push(constraint);
                for (var i = 0; i < boneCount; i++)
                    this.sortReset(constrained[i].children);
                for (var i = 0; i < boneCount; i++)
                    constrained[i].sorted = true;
            };
            _Skeleton.prototype.sortTransformConstraint = function (constraint) {
                constraint.active = constraint.target.isActive() && (!constraint.data.skinRequired || this.skin && Utils.contains(this.skin.constraints, constraint.data, true));
                if (!constraint.active)
                    return;
                this.sortBone(constraint.target);
                var constrained = constraint.bones;
                var boneCount = constrained.length;
                if (constraint.data.local) {
                    for (var i = 0; i < boneCount; i++) {
                        var child = constrained[i];
                        this.sortBone(child.parent);
                        this.sortBone(child);
                    }
                }
                else {
                    for (var i = 0; i < boneCount; i++) {
                        this.sortBone(constrained[i]);
                    }
                }
                this._updateCache.push(constraint);
                for (var i = 0; i < boneCount; i++)
                    this.sortReset(constrained[i].children);
                for (var i = 0; i < boneCount; i++)
                    constrained[i].sorted = true;
            };
            _Skeleton.prototype.sortPathConstraintAttachment = function (skin, slotIndex, slotBone) {
                var attachments = skin.attachments[slotIndex];
                if (!attachments)
                    return;
                for (var key in attachments) {
                    this.sortPathConstraintAttachmentWith(attachments[key], slotBone);
                }
            };
            _Skeleton.prototype.sortPathConstraintAttachmentWith = function (attachment, slotBone) {
                if (!(attachment instanceof PathAttachment))
                    return;
                var pathBones = attachment.bones;
                if (!pathBones)
                    this.sortBone(slotBone);
                else {
                    var bones = this.bones;
                    for (var i = 0, n = pathBones.length; i < n;) {
                        var nn = pathBones[i++];
                        nn += i;
                        while (i < nn)
                            this.sortBone(bones[pathBones[i++]]);
                    }
                }
            };
            _Skeleton.prototype.sortPhysicsConstraint = function (constraint) {
                var bone = constraint.bone;
                constraint.active = bone.active && (!constraint.data.skinRequired || this.skin != null && Utils.contains(this.skin.constraints, constraint.data, true));
                if (!constraint.active)
                    return;
                this.sortBone(bone);
                this._updateCache.push(constraint);
                this.sortReset(bone.children);
                bone.sorted = true;
            };
            _Skeleton.prototype.sortBone = function (bone) {
                if (!bone)
                    return;
                if (bone.sorted)
                    return;
                var parent = bone.parent;
                if (parent)
                    this.sortBone(parent);
                bone.sorted = true;
                this._updateCache.push(bone);
            };
            _Skeleton.prototype.sortReset = function (bones) {
                for (var i = 0, n = bones.length; i < n; i++) {
                    var bone = bones[i];
                    if (!bone.active)
                        continue;
                    if (bone.sorted)
                        this.sortReset(bone.children);
                    bone.sorted = false;
                }
            };
            _Skeleton.prototype.updateWorldTransform = function (physics) {
                if (physics === void 0 || physics === null)
                    throw new Error("physics is undefined");
                var bones = this.bones;
                for (var i = 0, n = bones.length; i < n; i++) {
                    var bone = bones[i];
                    bone.ax = bone.x;
                    bone.ay = bone.y;
                    bone.arotation = bone.rotation;
                    bone.ascaleX = bone.scaleX;
                    bone.ascaleY = bone.scaleY;
                    bone.ashearX = bone.shearX;
                    bone.ashearY = bone.shearY;
                }
                var updateCache = this._updateCache;
                for (var i = 0, n = updateCache.length; i < n; i++)
                    updateCache[i].update(physics);
            };
            _Skeleton.prototype.updateWorldTransformWith = function (physics, parent) {
                if (!parent)
                    throw new Error("parent cannot be null.");
                var bones = this.bones;
                for (var i = 1, n = bones.length; i < n; i++) {
                    var bone = bones[i];
                    bone.ax = bone.x;
                    bone.ay = bone.y;
                    bone.arotation = bone.rotation;
                    bone.ascaleX = bone.scaleX;
                    bone.ascaleY = bone.scaleY;
                    bone.ashearX = bone.shearX;
                    bone.ashearY = bone.shearY;
                }
                var rootBone = this.getRootBone();
                if (!rootBone)
                    throw new Error("Root bone must not be null.");
                var pa = parent.a, pb = parent.b, pc = parent.c, pd = parent.d;
                rootBone.worldX = pa * this.x + pb * this.y + parent.worldX;
                rootBone.worldY = pc * this.x + pd * this.y + parent.worldY;
                var rx = (rootBone.rotation + rootBone.shearX) * MathUtils.degRad;
                var ry = (rootBone.rotation + 90 + rootBone.shearY) * MathUtils.degRad;
                var la = Math.cos(rx) * rootBone.scaleX;
                var lb = Math.cos(ry) * rootBone.scaleY;
                var lc = Math.sin(rx) * rootBone.scaleX;
                var ld = Math.sin(ry) * rootBone.scaleY;
                rootBone.a = (pa * la + pb * lc) * this.scaleX;
                rootBone.b = (pa * lb + pb * ld) * this.scaleX;
                rootBone.c = (pc * la + pd * lc) * this.scaleY;
                rootBone.d = (pc * lb + pd * ld) * this.scaleY;
                var updateCache = this._updateCache;
                for (var i = 0, n = updateCache.length; i < n; i++) {
                    var updatable = updateCache[i];
                    if (updatable != rootBone)
                        updatable.update(physics);
                }
            };
            _Skeleton.prototype.setToSetupPose = function () {
                this.setBonesToSetupPose();
                this.setSlotsToSetupPose();
            };
            _Skeleton.prototype.setBonesToSetupPose = function () {
                var e_8, _q, e_9, _r, e_10, _s, e_11, _t, e_12, _u;
                try {
                    for (var _v = __values(this.bones), _w = _v.next(); !_w.done; _w = _v.next()) {
                        var bone = _w.value;
                        bone.setToSetupPose();
                    }
                }
                catch (e_8_1) { e_8 = { error: e_8_1 }; }
                finally {
                    try {
                        if (_w && !_w.done && (_q = _v.return)) _q.call(_v);
                    }
                    finally { if (e_8) throw e_8.error; }
                }
                try {
                    for (var _x = __values(this.ikConstraints), _y = _x.next(); !_y.done; _y = _x.next()) {
                        var constraint = _y.value;
                        constraint.setToSetupPose();
                    }
                }
                catch (e_9_1) { e_9 = { error: e_9_1 }; }
                finally {
                    try {
                        if (_y && !_y.done && (_r = _x.return)) _r.call(_x);
                    }
                    finally { if (e_9) throw e_9.error; }
                }
                try {
                    for (var _z = __values(this.transformConstraints), _0 = _z.next(); !_0.done; _0 = _z.next()) {
                        var constraint = _0.value;
                        constraint.setToSetupPose();
                    }
                }
                catch (e_10_1) { e_10 = { error: e_10_1 }; }
                finally {
                    try {
                        if (_0 && !_0.done && (_s = _z.return)) _s.call(_z);
                    }
                    finally { if (e_10) throw e_10.error; }
                }
                try {
                    for (var _1 = __values(this.pathConstraints), _2 = _1.next(); !_2.done; _2 = _1.next()) {
                        var constraint = _2.value;
                        constraint.setToSetupPose();
                    }
                }
                catch (e_11_1) { e_11 = { error: e_11_1 }; }
                finally {
                    try {
                        if (_2 && !_2.done && (_t = _1.return)) _t.call(_1);
                    }
                    finally { if (e_11) throw e_11.error; }
                }
                try {
                    for (var _3 = __values(this.physicsConstraints), _4 = _3.next(); !_4.done; _4 = _3.next()) {
                        var constraint = _4.value;
                        constraint.setToSetupPose();
                    }
                }
                catch (e_12_1) { e_12 = { error: e_12_1 }; }
                finally {
                    try {
                        if (_4 && !_4.done && (_u = _3.return)) _u.call(_3);
                    }
                    finally { if (e_12) throw e_12.error; }
                }
            };
            _Skeleton.prototype.setSlotsToSetupPose = function () {
                var slots = this.slots;
                Utils.arrayCopy(slots, 0, this.drawOrder, 0, slots.length);
                for (var i = 0, n = slots.length; i < n; i++)
                    slots[i].setToSetupPose();
            };
            _Skeleton.prototype.getRootBone = function () {
                if (this.bones.length == 0)
                    return null;
                return this.bones[0];
            };
            _Skeleton.prototype.findBone = function (boneName) {
                if (!boneName)
                    throw new Error("boneName cannot be null.");
                var bones = this.bones;
                for (var i = 0, n = bones.length; i < n; i++) {
                    var bone = bones[i];
                    if (bone.data.name == boneName)
                        return bone;
                }
                return null;
            };
            _Skeleton.prototype.findSlot = function (slotName) {
                if (!slotName)
                    throw new Error("slotName cannot be null.");
                var slots = this.slots;
                for (var i = 0, n = slots.length; i < n; i++) {
                    var slot = slots[i];
                    if (slot.data.name == slotName)
                        return slot;
                }
                return null;
            };
            _Skeleton.prototype.setSkinByName = function (skinName) {
                var skin = this.data.findSkin(skinName);
                if (!skin)
                    throw new Error("Skin not found: " + skinName);
                this.setSkin(skin);
            };
            _Skeleton.prototype.setSkin = function (newSkin) {
                if (newSkin == this.skin)
                    return;
                if (newSkin) {
                    if (this.skin)
                        newSkin.attachAll(this, this.skin);
                    else {
                        var slots = this.slots;
                        for (var i = 0, n = slots.length; i < n; i++) {
                            var slot = slots[i];
                            var name_1 = slot.data.attachmentName;
                            if (name_1) {
                                var attachment = newSkin.getAttachment(i, name_1);
                                if (attachment)
                                    slot.setAttachment(attachment);
                            }
                        }
                    }
                }
                this.skin = newSkin;
                this.updateCache();
            };
            _Skeleton.prototype.getAttachmentByName = function (slotName, attachmentName) {
                var slot = this.data.findSlot(slotName);
                if (!slot)
                    throw new Error("Can't find slot with name ".concat(slotName));
                return this.getAttachment(slot.index, attachmentName);
            };
            _Skeleton.prototype.getAttachment = function (slotIndex, attachmentName) {
                if (!attachmentName)
                    throw new Error("attachmentName cannot be null.");
                if (this.skin) {
                    var attachment = this.skin.getAttachment(slotIndex, attachmentName);
                    if (attachment)
                        return attachment;
                }
                if (this.data.defaultSkin)
                    return this.data.defaultSkin.getAttachment(slotIndex, attachmentName);
                return null;
            };
            _Skeleton.prototype.setAttachment = function (slotName, attachmentName) {
                if (!slotName)
                    throw new Error("slotName cannot be null.");
                var slots = this.slots;
                for (var i = 0, n = slots.length; i < n; i++) {
                    var slot = slots[i];
                    if (slot.data.name == slotName) {
                        var attachment = null;
                        if (attachmentName) {
                            attachment = this.getAttachment(i, attachmentName);
                            if (!attachment)
                                throw new Error("Attachment not found: " + attachmentName + ", for slot: " + slotName);
                        }
                        slot.setAttachment(attachment);
                        return;
                    }
                }
                throw new Error("Slot not found: " + slotName);
            };
            _Skeleton.prototype.findIkConstraint = function (constraintName) {
                var _q;
                if (!constraintName)
                    throw new Error("constraintName cannot be null.");
                return (_q = this.ikConstraints.find(function (constraint) { return constraint.data.name == constraintName; })) !== null && _q !== void 0 ? _q : null;
            };
            _Skeleton.prototype.findTransformConstraint = function (constraintName) {
                var _q;
                if (!constraintName)
                    throw new Error("constraintName cannot be null.");
                return (_q = this.transformConstraints.find(function (constraint) { return constraint.data.name == constraintName; })) !== null && _q !== void 0 ? _q : null;
            };
            _Skeleton.prototype.findPathConstraint = function (constraintName) {
                var _q;
                if (!constraintName)
                    throw new Error("constraintName cannot be null.");
                return (_q = this.pathConstraints.find(function (constraint) { return constraint.data.name == constraintName; })) !== null && _q !== void 0 ? _q : null;
            };
            _Skeleton.prototype.findPhysicsConstraint = function (constraintName) {
                var _q;
                if (constraintName == null)
                    throw new Error("constraintName cannot be null.");
                return (_q = this.physicsConstraints.find(function (constraint) { return constraint.data.name == constraintName; })) !== null && _q !== void 0 ? _q : null;
            };
            _Skeleton.prototype.getBoundsRect = function (clipper) {
                var offset = new Vector2();
                var size = new Vector2();
                this.getBounds(offset, size, void 0, clipper);
                return { x: offset.x, y: offset.y, width: size.x, height: size.y };
            };
            _Skeleton.prototype.getBounds = function (offset, size, temp, clipper) {
                if (temp === void 0) { temp = new Array(2); }
                if (clipper === void 0) { clipper = null; }
                if (!offset)
                    throw new Error("offset cannot be null.");
                if (!size)
                    throw new Error("size cannot be null.");
                var drawOrder = this.drawOrder;
                var minX = Number.POSITIVE_INFINITY, minY = Number.POSITIVE_INFINITY, maxX = Number.NEGATIVE_INFINITY, maxY = Number.NEGATIVE_INFINITY;
                for (var i = 0, n = drawOrder.length; i < n; i++) {
                    var slot = drawOrder[i];
                    if (!slot.bone.active)
                        continue;
                    var verticesLength = 0;
                    var vertices = null;
                    var triangles = null;
                    var attachment = slot.getAttachment();
                    if (attachment instanceof RegionAttachment) {
                        verticesLength = 8;
                        vertices = Utils.setArraySize(temp, verticesLength, 0);
                        attachment.computeWorldVertices(slot, vertices, 0, 2);
                        triangles = _p.quadTriangles;
                    }
                    else if (attachment instanceof MeshAttachment) {
                        var mesh = attachment;
                        verticesLength = mesh.worldVerticesLength;
                        vertices = Utils.setArraySize(temp, verticesLength, 0);
                        mesh.computeWorldVertices(slot, 0, verticesLength, vertices, 0, 2);
                        triangles = mesh.triangles;
                    }
                    else if (attachment instanceof ClippingAttachment && clipper != null) {
                        clipper.clipStart(slot, attachment);
                        continue;
                    }
                    if (vertices && triangles) {
                        if (clipper != null && clipper.isClipping()) {
                            clipper.clipTriangles(vertices, triangles, triangles.length);
                            vertices = clipper.clippedVertices;
                            verticesLength = clipper.clippedVertices.length;
                        }
                        for (var ii = 0, nn = vertices.length; ii < nn; ii += 2) {
                            var x = vertices[ii], y = vertices[ii + 1];
                            minX = Math.min(minX, x);
                            minY = Math.min(minY, y);
                            maxX = Math.max(maxX, x);
                            maxY = Math.max(maxY, y);
                        }
                    }
                    if (clipper != null)
                        clipper.clipEndWithSlot(slot);
                }
                if (clipper != null)
                    clipper.clipEnd();
                offset.set(minX, minY);
                size.set(maxX - minX, maxY - minY);
            };
            _Skeleton.prototype.update = function (delta) {
                this.time += delta;
            };
            _Skeleton.prototype.physicsTranslate = function (x, y) {
                var physicsConstraints = this.physicsConstraints;
                for (var i = 0, n = physicsConstraints.length; i < n; i++)
                    physicsConstraints[i].translate(x, y);
            };
            _Skeleton.prototype.physicsRotate = function (x, y, degrees) {
                var physicsConstraints = this.physicsConstraints;
                for (var i = 0, n = physicsConstraints.length; i < n; i++)
                    physicsConstraints[i].rotate(x, y, degrees);
            };
            return _Skeleton;
        }()),
        _p.quadTriangles = [0, 1, 2, 2, 3, 0],
        _p.yDown = false,
        _p);
    var Physics = (function (Physics2) {
        Physics2[Physics2["none"] = 0] = "none";
        Physics2[Physics2["reset"] = 1] = "reset";
        Physics2[Physics2["update"] = 2] = "update";
        Physics2[Physics2["pose"] = 3] = "pose";
        return Physics2;
    })(Physics || {});
    var PhysicsConstraintData = (function (_super) {
        __extends(class_57, _super);
        function class_57(name) {
            var _this = _super.call(this, name, 0, false) || this;
            _this._bone = null;
            _this.x = 0;
            _this.y = 0;
            _this.rotate = 0;
            _this.scaleX = 0;
            _this.shearX = 0;
            _this.limit = 0;
            _this.step = 0;
            _this.inertia = 0;
            _this.strength = 0;
            _this.damping = 0;
            _this.massInverse = 0;
            _this.wind = 0;
            _this.gravity = 0;
            _this.mix = 0;
            _this.inertiaGlobal = false;
            _this.strengthGlobal = false;
            _this.dampingGlobal = false;
            _this.massGlobal = false;
            _this.windGlobal = false;
            _this.gravityGlobal = false;
            _this.mixGlobal = false;
            return _this;
        }
        Object.defineProperty(class_57.prototype, "bone", {
            get: function () {
                if (!this._bone)
                    throw new Error("BoneData not set.");
                else
                    return this._bone;
            },
            set: function (boneData) {
                this._bone = boneData;
            },
            enumerable: false,
            configurable: true
        });
        return class_57;
    }(ConstraintData));
    var SkeletonData = (function () {
        function class_58() {
            this.name = null;
            this.bones = new Array();
            this.slots = new Array();
            this.skins = new Array();
            this.defaultSkin = null;
            this.events = new Array();
            this.animations = new Array();
            this.ikConstraints = new Array();
            this.transformConstraints = new Array();
            this.pathConstraints = new Array();
            this.physicsConstraints = new Array();
            this.x = 0;
            this.y = 0;
            this.width = 0;
            this.height = 0;
            this.referenceScale = 100;
            this.version = null;
            this.hash = null;
            this.fps = 0;
            this.imagesPath = null;
            this.audioPath = null;
        }
        class_58.prototype.findBone = function (boneName) {
            if (!boneName)
                throw new Error("boneName cannot be null.");
            var bones = this.bones;
            for (var i = 0, n = bones.length; i < n; i++) {
                var bone = bones[i];
                if (bone.name == boneName)
                    return bone;
            }
            return null;
        };
        class_58.prototype.findSlot = function (slotName) {
            if (!slotName)
                throw new Error("slotName cannot be null.");
            var slots = this.slots;
            for (var i = 0, n = slots.length; i < n; i++) {
                var slot = slots[i];
                if (slot.name == slotName)
                    return slot;
            }
            return null;
        };
        class_58.prototype.findSkin = function (skinName) {
            if (!skinName)
                throw new Error("skinName cannot be null.");
            var skins = this.skins;
            for (var i = 0, n = skins.length; i < n; i++) {
                var skin = skins[i];
                if (skin.name == skinName)
                    return skin;
            }
            return null;
        };
        class_58.prototype.findEvent = function (eventDataName) {
            if (!eventDataName)
                throw new Error("eventDataName cannot be null.");
            var events = this.events;
            for (var i = 0, n = events.length; i < n; i++) {
                var event_4 = events[i];
                if (event_4.name == eventDataName)
                    return event_4;
            }
            return null;
        };
        class_58.prototype.findAnimation = function (animationName) {
            if (!animationName)
                throw new Error("animationName cannot be null.");
            var animations = this.animations;
            for (var i = 0, n = animations.length; i < n; i++) {
                var animation = animations[i];
                if (animation.name == animationName)
                    return animation;
            }
            return null;
        };
        class_58.prototype.findIkConstraint = function (constraintName) {
            if (!constraintName)
                throw new Error("constraintName cannot be null.");
            var ikConstraints = this.ikConstraints;
            for (var i = 0, n = ikConstraints.length; i < n; i++) {
                var constraint = ikConstraints[i];
                if (constraint.name == constraintName)
                    return constraint;
            }
            return null;
        };
        class_58.prototype.findTransformConstraint = function (constraintName) {
            if (!constraintName)
                throw new Error("constraintName cannot be null.");
            var transformConstraints = this.transformConstraints;
            for (var i = 0, n = transformConstraints.length; i < n; i++) {
                var constraint = transformConstraints[i];
                if (constraint.name == constraintName)
                    return constraint;
            }
            return null;
        };
        class_58.prototype.findPathConstraint = function (constraintName) {
            if (!constraintName)
                throw new Error("constraintName cannot be null.");
            var pathConstraints = this.pathConstraints;
            for (var i = 0, n = pathConstraints.length; i < n; i++) {
                var constraint = pathConstraints[i];
                if (constraint.name == constraintName)
                    return constraint;
            }
            return null;
        };
        class_58.prototype.findPhysicsConstraint = function (constraintName) {
            if (!constraintName)
                throw new Error("constraintName cannot be null.");
            var physicsConstraints = this.physicsConstraints;
            for (var i = 0, n = physicsConstraints.length; i < n; i++) {
                var constraint = physicsConstraints[i];
                if (constraint.name == constraintName)
                    return constraint;
            }
            return null;
        };
        return class_58;
    }());
    var SkinEntry = (function () {
        function SkinEntry(slotIndex, name, attachment) {
            if (slotIndex === void 0) { slotIndex = 0; }
            this.slotIndex = slotIndex;
            this.name = name;
            this.attachment = attachment;
        }
        return SkinEntry;
    }());
    var Skin = (function () {
        function class_59(name) {
            this.attachments = new Array();
            this.bones = Array();
            this.constraints = new Array();
            this.color = new Color(0.99607843, 0.61960787, 0.30980393, 1);
            if (!name)
                throw new Error("name cannot be null.");
            this.name = name;
        }
        class_59.prototype.setAttachment = function (slotIndex, name, attachment) {
            if (!attachment)
                throw new Error("attachment cannot be null.");
            var attachments = this.attachments;
            if (slotIndex >= attachments.length)
                attachments.length = slotIndex + 1;
            if (!attachments[slotIndex])
                attachments[slotIndex] = {};
            attachments[slotIndex][name] = attachment;
        };
        class_59.prototype.addSkin = function (skin) {
            for (var i = 0; i < skin.bones.length; i++) {
                var bone = skin.bones[i];
                var contained = false;
                for (var ii = 0; ii < this.bones.length; ii++) {
                    if (this.bones[ii] == bone) {
                        contained = true;
                        break;
                    }
                }
                if (!contained)
                    this.bones.push(bone);
            }
            for (var i = 0; i < skin.constraints.length; i++) {
                var constraint = skin.constraints[i];
                var contained = false;
                for (var ii = 0; ii < this.constraints.length; ii++) {
                    if (this.constraints[ii] == constraint) {
                        contained = true;
                        break;
                    }
                }
                if (!contained)
                    this.constraints.push(constraint);
            }
            var attachments = skin.getAttachments();
            for (var i = 0; i < attachments.length; i++) {
                var attachment = attachments[i];
                this.setAttachment(attachment.slotIndex, attachment.name, attachment.attachment);
            }
        };
        class_59.prototype.copySkin = function (skin) {
            for (var i = 0; i < skin.bones.length; i++) {
                var bone = skin.bones[i];
                var contained = false;
                for (var ii = 0; ii < this.bones.length; ii++) {
                    if (this.bones[ii] == bone) {
                        contained = true;
                        break;
                    }
                }
                if (!contained)
                    this.bones.push(bone);
            }
            for (var i = 0; i < skin.constraints.length; i++) {
                var constraint = skin.constraints[i];
                var contained = false;
                for (var ii = 0; ii < this.constraints.length; ii++) {
                    if (this.constraints[ii] == constraint) {
                        contained = true;
                        break;
                    }
                }
                if (!contained)
                    this.constraints.push(constraint);
            }
            var attachments = skin.getAttachments();
            for (var i = 0; i < attachments.length; i++) {
                var attachment = attachments[i];
                if (!attachment.attachment)
                    continue;
                if (attachment.attachment instanceof MeshAttachment) {
                    attachment.attachment = attachment.attachment.newLinkedMesh();
                    this.setAttachment(attachment.slotIndex, attachment.name, attachment.attachment);
                }
                else {
                    attachment.attachment = attachment.attachment.copy();
                    this.setAttachment(attachment.slotIndex, attachment.name, attachment.attachment);
                }
            }
        };
        class_59.prototype.getAttachment = function (slotIndex, name) {
            var dictionary = this.attachments[slotIndex];
            return dictionary ? dictionary[name] : null;
        };
        class_59.prototype.removeAttachment = function (slotIndex, name) {
            var dictionary = this.attachments[slotIndex];
            if (dictionary)
                delete dictionary[name];
        };
        class_59.prototype.getAttachments = function () {
            var entries = new Array();
            for (var i = 0; i < this.attachments.length; i++) {
                var slotAttachments = this.attachments[i];
                if (slotAttachments) {
                    for (var name_2 in slotAttachments) {
                        var attachment = slotAttachments[name_2];
                        if (attachment)
                            entries.push(new SkinEntry(i, name_2, attachment));
                    }
                }
            }
            return entries;
        };
        class_59.prototype.getAttachmentsForSlot = function (slotIndex, attachments) {
            var slotAttachments = this.attachments[slotIndex];
            if (slotAttachments) {
                for (var name_3 in slotAttachments) {
                    var attachment = slotAttachments[name_3];
                    if (attachment)
                        attachments.push(new SkinEntry(slotIndex, name_3, attachment));
                }
            }
        };
        class_59.prototype.clear = function () {
            this.attachments.length = 0;
            this.bones.length = 0;
            this.constraints.length = 0;
        };
        class_59.prototype.attachAll = function (skeleton, oldSkin) {
            var slotIndex = 0;
            for (var i = 0; i < skeleton.slots.length; i++) {
                var slot = skeleton.slots[i];
                var slotAttachment = slot.getAttachment();
                if (slotAttachment && slotIndex < oldSkin.attachments.length) {
                    var dictionary = oldSkin.attachments[slotIndex];
                    for (var key in dictionary) {
                        var skinAttachment = dictionary[key];
                        if (slotAttachment == skinAttachment) {
                            var attachment = this.getAttachment(slotIndex, key);
                            if (attachment)
                                slot.setAttachment(attachment);
                            break;
                        }
                    }
                }
                slotIndex++;
            }
        };
        return class_59;
    }());
    var SlotData = (function () {
        function class_60(index, name, boneData) {
            this.index = 0;
            this.color = new Color(1, 1, 1, 1);
            this.darkColor = null;
            this.attachmentName = null;
            this.blendMode = 0;
            this.visible = true;
            if (index < 0)
                throw new Error("index must be >= 0.");
            if (!name)
                throw new Error("name cannot be null.");
            if (!boneData)
                throw new Error("boneData cannot be null.");
            this.index = index;
            this.name = name;
            this.boneData = boneData;
        }
        return class_60;
    }());
    var BlendMode = (function (BlendMode2) {
        BlendMode2[BlendMode2["Normal"] = 0] = "Normal";
        BlendMode2[BlendMode2["Additive"] = 1] = "Additive";
        BlendMode2[BlendMode2["Multiply"] = 2] = "Multiply";
        BlendMode2[BlendMode2["Screen"] = 3] = "Screen";
        return BlendMode2;
    })(BlendMode || {});
    var TransformConstraintData = (function (_super) {
        __extends(class_61, _super);
        function class_61(name) {
            var _this = _super.call(this, name, 0, false) || this;
            _this.bones = new Array();
            _this._target = null;
            _this.mixRotate = 0;
            _this.mixX = 0;
            _this.mixY = 0;
            _this.mixScaleX = 0;
            _this.mixScaleY = 0;
            _this.mixShearY = 0;
            _this.offsetRotation = 0;
            _this.offsetX = 0;
            _this.offsetY = 0;
            _this.offsetScaleX = 0;
            _this.offsetScaleY = 0;
            _this.offsetShearY = 0;
            _this.relative = false;
            _this.local = false;
            return _this;
        }
        Object.defineProperty(class_61.prototype, "target", {
            get: function () {
                if (!this._target)
                    throw new Error("BoneData not set.");
                else
                    return this._target;
            },
            set: function (boneData) {
                this._target = boneData;
            },
            enumerable: false,
            configurable: true
        });
        return class_61;
    }(ConstraintData));
    var SkeletonBinary = (function () {
        function class_62(attachmentLoader) {
            this.scale = 1;
            this.linkedMeshes = new Array();
            this.attachmentLoader = attachmentLoader;
        }
        class_62.prototype.readSkeletonData = function (binary) {
            var _q;
            var scale = this.scale;
            var skeletonData = new SkeletonData();
            skeletonData.name = "";
            var input = new BinaryInput(binary);
            var lowHash = input.readInt32();
            var highHash = input.readInt32();
            skeletonData.hash = highHash == 0 && lowHash == 0 ? null : highHash.toString(16) + lowHash.toString(16);
            skeletonData.version = input.readString();
            skeletonData.x = input.readFloat();
            skeletonData.y = input.readFloat();
            skeletonData.width = input.readFloat();
            skeletonData.height = input.readFloat();
            skeletonData.referenceScale = input.readFloat() * scale;
            var nonessential = input.readBoolean();
            if (nonessential) {
                skeletonData.fps = input.readFloat();
                skeletonData.imagesPath = input.readString();
                skeletonData.audioPath = input.readString();
            }
            var n = 0;
            n = input.readInt(true);
            for (var i = 0; i < n; i++) {
                var str = input.readString();
                if (!str)
                    throw new Error("String in string table must not be null.");
                input.strings.push(str);
            }
            n = input.readInt(true);
            for (var i = 0; i < n; i++) {
                var name_4 = input.readString();
                if (!name_4)
                    throw new Error("Bone name must not be null.");
                var parent_2 = i == 0 ? null : skeletonData.bones[input.readInt(true)];
                var data = new BoneData(i, name_4, parent_2);
                data.rotation = input.readFloat();
                data.x = input.readFloat() * scale;
                data.y = input.readFloat() * scale;
                data.scaleX = input.readFloat();
                data.scaleY = input.readFloat();
                data.shearX = input.readFloat();
                data.shearY = input.readFloat();
                data.length = input.readFloat() * scale;
                data.inherit = input.readByte();
                data.skinRequired = input.readBoolean();
                if (nonessential) {
                    Color.rgba8888ToColor(data.color, input.readInt32());
                    data.icon = (_q = input.readString()) !== null && _q !== void 0 ? _q : void 0;
                    data.visible = input.readBoolean();
                }
                skeletonData.bones.push(data);
            }
            n = input.readInt(true);
            for (var i = 0; i < n; i++) {
                var slotName = input.readString();
                if (!slotName)
                    throw new Error("Slot name must not be null.");
                var boneData = skeletonData.bones[input.readInt(true)];
                var data = new SlotData(i, slotName, boneData);
                Color.rgba8888ToColor(data.color, input.readInt32());
                var darkColor = input.readInt32();
                if (darkColor != -1)
                    Color.rgb888ToColor(data.darkColor = new Color(), darkColor);
                data.attachmentName = input.readStringRef();
                data.blendMode = input.readInt(true);
                if (nonessential)
                    data.visible = input.readBoolean();
                skeletonData.slots.push(data);
            }
            n = input.readInt(true);
            for (var i = 0, nn = void 0; i < n; i++) {
                var name_5 = input.readString();
                if (!name_5)
                    throw new Error("IK constraint data name must not be null.");
                var data = new IkConstraintData(name_5);
                data.order = input.readInt(true);
                nn = input.readInt(true);
                for (var ii = 0; ii < nn; ii++)
                    data.bones.push(skeletonData.bones[input.readInt(true)]);
                data.target = skeletonData.bones[input.readInt(true)];
                var flags = input.readByte();
                data.skinRequired = (flags & 1) != 0;
                data.bendDirection = (flags & 2) != 0 ? 1 : -1;
                data.compress = (flags & 4) != 0;
                data.stretch = (flags & 8) != 0;
                data.uniform = (flags & 16) != 0;
                if ((flags & 32) != 0)
                    data.mix = (flags & 64) != 0 ? input.readFloat() : 1;
                if ((flags & 128) != 0)
                    data.softness = input.readFloat() * scale;
                skeletonData.ikConstraints.push(data);
            }
            n = input.readInt(true);
            for (var i = 0, nn = void 0; i < n; i++) {
                var name_6 = input.readString();
                if (!name_6)
                    throw new Error("Transform constraint data name must not be null.");
                var data = new TransformConstraintData(name_6);
                data.order = input.readInt(true);
                nn = input.readInt(true);
                for (var ii = 0; ii < nn; ii++)
                    data.bones.push(skeletonData.bones[input.readInt(true)]);
                data.target = skeletonData.bones[input.readInt(true)];
                var flags = input.readByte();
                data.skinRequired = (flags & 1) != 0;
                data.local = (flags & 2) != 0;
                data.relative = (flags & 4) != 0;
                if ((flags & 8) != 0)
                    data.offsetRotation = input.readFloat();
                if ((flags & 16) != 0)
                    data.offsetX = input.readFloat() * scale;
                if ((flags & 32) != 0)
                    data.offsetY = input.readFloat() * scale;
                if ((flags & 64) != 0)
                    data.offsetScaleX = input.readFloat();
                if ((flags & 128) != 0)
                    data.offsetScaleY = input.readFloat();
                flags = input.readByte();
                if ((flags & 1) != 0)
                    data.offsetShearY = input.readFloat();
                if ((flags & 2) != 0)
                    data.mixRotate = input.readFloat();
                if ((flags & 4) != 0)
                    data.mixX = input.readFloat();
                if ((flags & 8) != 0)
                    data.mixY = input.readFloat();
                if ((flags & 16) != 0)
                    data.mixScaleX = input.readFloat();
                if ((flags & 32) != 0)
                    data.mixScaleY = input.readFloat();
                if ((flags & 64) != 0)
                    data.mixShearY = input.readFloat();
                skeletonData.transformConstraints.push(data);
            }
            n = input.readInt(true);
            for (var i = 0, nn = void 0; i < n; i++) {
                var name_7 = input.readString();
                if (!name_7)
                    throw new Error("Path constraint data name must not be null.");
                var data = new PathConstraintData(name_7);
                data.order = input.readInt(true);
                data.skinRequired = input.readBoolean();
                nn = input.readInt(true);
                for (var ii = 0; ii < nn; ii++)
                    data.bones.push(skeletonData.bones[input.readInt(true)]);
                data.target = skeletonData.slots[input.readInt(true)];
                var flags = input.readByte();
                data.positionMode = flags & 1;
                data.spacingMode = flags >> 1 & 3;
                data.rotateMode = flags >> 3 & 3;
                if ((flags & 128) != 0)
                    data.offsetRotation = input.readFloat();
                data.position = input.readFloat();
                if (data.positionMode == 0)
                    data.position *= scale;
                data.spacing = input.readFloat();
                if (data.spacingMode == 0 || data.spacingMode == 1)
                    data.spacing *= scale;
                data.mixRotate = input.readFloat();
                data.mixX = input.readFloat();
                data.mixY = input.readFloat();
                skeletonData.pathConstraints.push(data);
            }
            n = input.readInt(true);
            for (var i = 0, nn = void 0; i < n; i++) {
                var name_8 = input.readString();
                if (!name_8)
                    throw new Error("Physics constraint data name must not be null.");
                var data = new PhysicsConstraintData(name_8);
                data.order = input.readInt(true);
                data.bone = skeletonData.bones[input.readInt(true)];
                var flags = input.readByte();
                data.skinRequired = (flags & 1) != 0;
                if ((flags & 2) != 0)
                    data.x = input.readFloat();
                if ((flags & 4) != 0)
                    data.y = input.readFloat();
                if ((flags & 8) != 0)
                    data.rotate = input.readFloat();
                if ((flags & 16) != 0)
                    data.scaleX = input.readFloat();
                if ((flags & 32) != 0)
                    data.shearX = input.readFloat();
                data.limit = ((flags & 64) != 0 ? input.readFloat() : 5e3) * scale;
                data.step = 1 / input.readUnsignedByte();
                data.inertia = input.readFloat();
                data.strength = input.readFloat();
                data.damping = input.readFloat();
                data.massInverse = (flags & 128) != 0 ? input.readFloat() : 1;
                data.wind = input.readFloat();
                data.gravity = input.readFloat();
                flags = input.readByte();
                if ((flags & 1) != 0)
                    data.inertiaGlobal = true;
                if ((flags & 2) != 0)
                    data.strengthGlobal = true;
                if ((flags & 4) != 0)
                    data.dampingGlobal = true;
                if ((flags & 8) != 0)
                    data.massGlobal = true;
                if ((flags & 16) != 0)
                    data.windGlobal = true;
                if ((flags & 32) != 0)
                    data.gravityGlobal = true;
                if ((flags & 64) != 0)
                    data.mixGlobal = true;
                data.mix = (flags & 128) != 0 ? input.readFloat() : 1;
                skeletonData.physicsConstraints.push(data);
            }
            var defaultSkin = this.readSkin(input, skeletonData, true, nonessential);
            if (defaultSkin) {
                skeletonData.defaultSkin = defaultSkin;
                skeletonData.skins.push(defaultSkin);
            }
            {
                var i = skeletonData.skins.length;
                Utils.setArraySize(skeletonData.skins, n = i + input.readInt(true));
                for (; i < n; i++) {
                    var skin = this.readSkin(input, skeletonData, false, nonessential);
                    if (!skin)
                        throw new Error("readSkin() should not have returned null.");
                    skeletonData.skins[i] = skin;
                }
            }
            n = this.linkedMeshes.length;
            for (var i = 0; i < n; i++) {
                var linkedMesh = this.linkedMeshes[i];
                var skin = skeletonData.skins[linkedMesh.skinIndex];
                if (!linkedMesh.parent)
                    throw new Error("Linked mesh parent must not be null");
                var parent_3 = skin.getAttachment(linkedMesh.slotIndex, linkedMesh.parent);
                if (!parent_3)
                    throw new Error("Parent mesh not found: ".concat(linkedMesh.parent));
                linkedMesh.mesh.timelineAttachment = linkedMesh.inheritTimeline ? parent_3 : linkedMesh.mesh;
                linkedMesh.mesh.setParentMesh(parent_3);
                if (linkedMesh.mesh.region != null)
                    linkedMesh.mesh.updateRegion();
            }
            this.linkedMeshes.length = 0;
            n = input.readInt(true);
            for (var i = 0; i < n; i++) {
                var eventName = input.readString();
                if (!eventName)
                    throw new Error("Event data name must not be null");
                var data = new EventData(eventName);
                data.intValue = input.readInt(false);
                data.floatValue = input.readFloat();
                data.stringValue = input.readString();
                data.audioPath = input.readString();
                if (data.audioPath) {
                    data.volume = input.readFloat();
                    data.balance = input.readFloat();
                }
                skeletonData.events.push(data);
            }
            n = input.readInt(true);
            for (var i = 0; i < n; i++) {
                var animationName = input.readString();
                if (!animationName)
                    throw new Error("Animatio name must not be null.");
                skeletonData.animations.push(this.readAnimation(input, animationName, skeletonData));
            }
            return skeletonData;
        };
        class_62.prototype.readSkin = function (input, skeletonData, defaultSkin, nonessential) {
            var skin = null;
            var slotCount = 0;
            if (defaultSkin) {
                slotCount = input.readInt(true);
                if (slotCount == 0)
                    return null;
                skin = new Skin("default");
            }
            else {
                var skinName = input.readString();
                if (!skinName)
                    throw new Error("Skin name must not be null.");
                skin = new Skin(skinName);
                if (nonessential)
                    Color.rgba8888ToColor(skin.color, input.readInt32());
                skin.bones.length = input.readInt(true);
                for (var i = 0, n = skin.bones.length; i < n; i++)
                    skin.bones[i] = skeletonData.bones[input.readInt(true)];
                for (var i = 0, n = input.readInt(true); i < n; i++)
                    skin.constraints.push(skeletonData.ikConstraints[input.readInt(true)]);
                for (var i = 0, n = input.readInt(true); i < n; i++)
                    skin.constraints.push(skeletonData.transformConstraints[input.readInt(true)]);
                for (var i = 0, n = input.readInt(true); i < n; i++)
                    skin.constraints.push(skeletonData.pathConstraints[input.readInt(true)]);
                for (var i = 0, n = input.readInt(true); i < n; i++)
                    skin.constraints.push(skeletonData.physicsConstraints[input.readInt(true)]);
                slotCount = input.readInt(true);
            }
            for (var i = 0; i < slotCount; i++) {
                var slotIndex = input.readInt(true);
                for (var ii = 0, nn = input.readInt(true); ii < nn; ii++) {
                    var name_9 = input.readStringRef();
                    if (!name_9)
                        throw new Error("Attachment name must not be null");
                    var attachment = this.readAttachment(input, skeletonData, skin, slotIndex, name_9, nonessential);
                    if (attachment)
                        skin.setAttachment(slotIndex, name_9, attachment);
                }
            }
            return skin;
        };
        class_62.prototype.readAttachment = function (input, skeletonData, skin, slotIndex, attachmentName, nonessential) {
            var scale = this.scale;
            var flags = input.readByte();
            var name = (flags & 8) != 0 ? input.readStringRef() : attachmentName;
            if (!name)
                throw new Error("Attachment name must not be null");
            switch (flags & 7) {
                case 0: {
                    var path = (flags & 16) != 0 ? input.readStringRef() : null;
                    var color = (flags & 32) != 0 ? input.readInt32() : 4294967295;
                    var sequence = (flags & 64) != 0 ? this.readSequence(input) : null;
                    var rotation = (flags & 128) != 0 ? input.readFloat() : 0;
                    var x = input.readFloat();
                    var y = input.readFloat();
                    var scaleX = input.readFloat();
                    var scaleY = input.readFloat();
                    var width = input.readFloat();
                    var height = input.readFloat();
                    if (!path)
                        path = name;
                    var region = this.attachmentLoader.newRegionAttachment(skin, name, path, sequence);
                    if (!region)
                        return null;
                    region.path = path;
                    region.x = x * scale;
                    region.y = y * scale;
                    region.scaleX = scaleX;
                    region.scaleY = scaleY;
                    region.rotation = rotation;
                    region.width = width * scale;
                    region.height = height * scale;
                    Color.rgba8888ToColor(region.color, color);
                    region.sequence = sequence;
                    if (sequence == null)
                        region.updateRegion();
                    return region;
                }
                case 1: {
                    var vertices = this.readVertices(input, (flags & 16) != 0);
                    var color = nonessential ? input.readInt32() : 0;
                    var box = this.attachmentLoader.newBoundingBoxAttachment(skin, name);
                    if (!box)
                        return null;
                    box.worldVerticesLength = vertices.length;
                    box.vertices = vertices.vertices;
                    box.bones = vertices.bones;
                    if (nonessential)
                        Color.rgba8888ToColor(box.color, color);
                    return box;
                }
                case 2: {
                    var path = (flags & 16) != 0 ? input.readStringRef() : name;
                    var color = (flags & 32) != 0 ? input.readInt32() : 4294967295;
                    var sequence = (flags & 64) != 0 ? this.readSequence(input) : null;
                    var hullLength = input.readInt(true);
                    var vertices = this.readVertices(input, (flags & 128) != 0);
                    var uvs = this.readFloatArray(input, vertices.length, 1);
                    var triangles = this.readShortArray(input, (vertices.length - hullLength - 2) * 3);
                    var edges = [];
                    var width = 0, height = 0;
                    if (nonessential) {
                        edges = this.readShortArray(input, input.readInt(true));
                        width = input.readFloat();
                        height = input.readFloat();
                    }
                    if (!path)
                        path = name;
                    var mesh = this.attachmentLoader.newMeshAttachment(skin, name, path, sequence);
                    if (!mesh)
                        return null;
                    mesh.path = path;
                    Color.rgba8888ToColor(mesh.color, color);
                    mesh.bones = vertices.bones;
                    mesh.vertices = vertices.vertices;
                    mesh.worldVerticesLength = vertices.length;
                    mesh.triangles = triangles;
                    mesh.regionUVs = uvs;
                    if (sequence == null)
                        mesh.updateRegion();
                    mesh.hullLength = hullLength << 1;
                    mesh.sequence = sequence;
                    if (nonessential) {
                        mesh.edges = edges;
                        mesh.width = width * scale;
                        mesh.height = height * scale;
                    }
                    return mesh;
                }
                case 3: {
                    var path = (flags & 16) != 0 ? input.readStringRef() : name;
                    if (path == null)
                        throw new Error("Path of linked mesh must not be null");
                    var color = (flags & 32) != 0 ? input.readInt32() : 4294967295;
                    var sequence = (flags & 64) != 0 ? this.readSequence(input) : null;
                    var inheritTimelines = (flags & 128) != 0;
                    var skinIndex = input.readInt(true);
                    var parent_4 = input.readStringRef();
                    var width = 0, height = 0;
                    if (nonessential) {
                        width = input.readFloat();
                        height = input.readFloat();
                    }
                    var mesh = this.attachmentLoader.newMeshAttachment(skin, name, path, sequence);
                    if (!mesh)
                        return null;
                    mesh.path = path;
                    Color.rgba8888ToColor(mesh.color, color);
                    mesh.sequence = sequence;
                    if (nonessential) {
                        mesh.width = width * scale;
                        mesh.height = height * scale;
                    }
                    this.linkedMeshes.push(new LinkedMesh(mesh, skinIndex, slotIndex, parent_4, inheritTimelines));
                    return mesh;
                }
                case 4: {
                    var closed2 = (flags & 16) != 0;
                    var constantSpeed = (flags & 32) != 0;
                    var vertices = this.readVertices(input, (flags & 64) != 0);
                    var lengths = Utils.newArray(vertices.length / 6, 0);
                    for (var i = 0, n = lengths.length; i < n; i++)
                        lengths[i] = input.readFloat() * scale;
                    var color = nonessential ? input.readInt32() : 0;
                    var path = this.attachmentLoader.newPathAttachment(skin, name);
                    if (!path)
                        return null;
                    path.closed = closed2;
                    path.constantSpeed = constantSpeed;
                    path.worldVerticesLength = vertices.length;
                    path.vertices = vertices.vertices;
                    path.bones = vertices.bones;
                    path.lengths = lengths;
                    if (nonessential)
                        Color.rgba8888ToColor(path.color, color);
                    return path;
                }
                case 5: {
                    var rotation = input.readFloat();
                    var x = input.readFloat();
                    var y = input.readFloat();
                    var color = nonessential ? input.readInt32() : 0;
                    var point = this.attachmentLoader.newPointAttachment(skin, name);
                    if (!point)
                        return null;
                    point.x = x * scale;
                    point.y = y * scale;
                    point.rotation = rotation;
                    if (nonessential)
                        Color.rgba8888ToColor(point.color, color);
                    return point;
                }
                case 6: {
                    var endSlotIndex = input.readInt(true);
                    var vertices = this.readVertices(input, (flags & 16) != 0);
                    var color = nonessential ? input.readInt32() : 0;
                    var clip = this.attachmentLoader.newClippingAttachment(skin, name);
                    if (!clip)
                        return null;
                    clip.endSlot = skeletonData.slots[endSlotIndex];
                    clip.worldVerticesLength = vertices.length;
                    clip.vertices = vertices.vertices;
                    clip.bones = vertices.bones;
                    if (nonessential)
                        Color.rgba8888ToColor(clip.color, color);
                    return clip;
                }
            }
            return null;
        };
        class_62.prototype.readSequence = function (input) {
            var sequence = new Sequence(input.readInt(true));
            sequence.start = input.readInt(true);
            sequence.digits = input.readInt(true);
            sequence.setupIndex = input.readInt(true);
            return sequence;
        };
        class_62.prototype.readVertices = function (input, weighted) {
            var scale = this.scale;
            var vertexCount = input.readInt(true);
            var vertices = new Vertices();
            vertices.length = vertexCount << 1;
            if (!weighted) {
                vertices.vertices = this.readFloatArray(input, vertices.length, scale);
                return vertices;
            }
            var weights = new Array();
            var bonesArray = new Array();
            for (var i = 0; i < vertexCount; i++) {
                var boneCount = input.readInt(true);
                bonesArray.push(boneCount);
                for (var ii = 0; ii < boneCount; ii++) {
                    bonesArray.push(input.readInt(true));
                    weights.push(input.readFloat() * scale);
                    weights.push(input.readFloat() * scale);
                    weights.push(input.readFloat());
                }
            }
            vertices.vertices = Utils.toFloatArray(weights);
            vertices.bones = bonesArray;
            return vertices;
        };
        class_62.prototype.readFloatArray = function (input, n, scale) {
            var array = new Array(n);
            if (scale == 1) {
                for (var i = 0; i < n; i++)
                    array[i] = input.readFloat();
            }
            else {
                for (var i = 0; i < n; i++)
                    array[i] = input.readFloat() * scale;
            }
            return array;
        };
        class_62.prototype.readShortArray = function (input, n) {
            var array = new Array(n);
            for (var i = 0; i < n; i++)
                array[i] = input.readInt(true);
            return array;
        };
        class_62.prototype.readAnimation = function (input, name, skeletonData) {
            input.readInt(true);
            var timelines = new Array();
            var scale = this.scale;
            for (var i = 0, n = input.readInt(true); i < n; i++) {
                var slotIndex = input.readInt(true);
                for (var ii = 0, nn = input.readInt(true); ii < nn; ii++) {
                    var timelineType = input.readByte();
                    var frameCount = input.readInt(true);
                    var frameLast = frameCount - 1;
                    switch (timelineType) {
                        case SLOT_ATTACHMENT: {
                            var timeline = new AttachmentTimeline(frameCount, slotIndex);
                            for (var frame = 0; frame < frameCount; frame++)
                                timeline.setFrame(frame, input.readFloat(), input.readStringRef());
                            timelines.push(timeline);
                            break;
                        }
                        case SLOT_RGBA: {
                            var bezierCount = input.readInt(true);
                            var timeline = new RGBATimeline(frameCount, bezierCount, slotIndex);
                            var time = input.readFloat();
                            var r = input.readUnsignedByte() / 255;
                            var g = input.readUnsignedByte() / 255;
                            var b = input.readUnsignedByte() / 255;
                            var a = input.readUnsignedByte() / 255;
                            for (var frame = 0, bezier = 0;; frame++) {
                                timeline.setFrame(frame, time, r, g, b, a);
                                if (frame == frameLast)
                                    break;
                                var time2 = input.readFloat();
                                var r2 = input.readUnsignedByte() / 255;
                                var g2 = input.readUnsignedByte() / 255;
                                var b2 = input.readUnsignedByte() / 255;
                                var a2 = input.readUnsignedByte() / 255;
                                switch (input.readByte()) {
                                    case CURVE_STEPPED:
                                        timeline.setStepped(frame);
                                        break;
                                    case CURVE_BEZIER:
                                        setBezier(input, timeline, bezier++, frame, 0, time, time2, r, r2, 1);
                                        setBezier(input, timeline, bezier++, frame, 1, time, time2, g, g2, 1);
                                        setBezier(input, timeline, bezier++, frame, 2, time, time2, b, b2, 1);
                                        setBezier(input, timeline, bezier++, frame, 3, time, time2, a, a2, 1);
                                }
                                time = time2;
                                r = r2;
                                g = g2;
                                b = b2;
                                a = a2;
                            }
                            timelines.push(timeline);
                            break;
                        }
                        case SLOT_RGB: {
                            var bezierCount = input.readInt(true);
                            var timeline = new RGBTimeline(frameCount, bezierCount, slotIndex);
                            var time = input.readFloat();
                            var r = input.readUnsignedByte() / 255;
                            var g = input.readUnsignedByte() / 255;
                            var b = input.readUnsignedByte() / 255;
                            for (var frame = 0, bezier = 0;; frame++) {
                                timeline.setFrame(frame, time, r, g, b);
                                if (frame == frameLast)
                                    break;
                                var time2 = input.readFloat();
                                var r2 = input.readUnsignedByte() / 255;
                                var g2 = input.readUnsignedByte() / 255;
                                var b2 = input.readUnsignedByte() / 255;
                                switch (input.readByte()) {
                                    case CURVE_STEPPED:
                                        timeline.setStepped(frame);
                                        break;
                                    case CURVE_BEZIER:
                                        setBezier(input, timeline, bezier++, frame, 0, time, time2, r, r2, 1);
                                        setBezier(input, timeline, bezier++, frame, 1, time, time2, g, g2, 1);
                                        setBezier(input, timeline, bezier++, frame, 2, time, time2, b, b2, 1);
                                }
                                time = time2;
                                r = r2;
                                g = g2;
                                b = b2;
                            }
                            timelines.push(timeline);
                            break;
                        }
                        case SLOT_RGBA2: {
                            var bezierCount = input.readInt(true);
                            var timeline = new RGBA2Timeline(frameCount, bezierCount, slotIndex);
                            var time = input.readFloat();
                            var r = input.readUnsignedByte() / 255;
                            var g = input.readUnsignedByte() / 255;
                            var b = input.readUnsignedByte() / 255;
                            var a = input.readUnsignedByte() / 255;
                            var r2 = input.readUnsignedByte() / 255;
                            var g2 = input.readUnsignedByte() / 255;
                            var b2 = input.readUnsignedByte() / 255;
                            for (var frame = 0, bezier = 0;; frame++) {
                                timeline.setFrame(frame, time, r, g, b, a, r2, g2, b2);
                                if (frame == frameLast)
                                    break;
                                var time2 = input.readFloat();
                                var nr = input.readUnsignedByte() / 255;
                                var ng = input.readUnsignedByte() / 255;
                                var nb = input.readUnsignedByte() / 255;
                                var na = input.readUnsignedByte() / 255;
                                var nr2 = input.readUnsignedByte() / 255;
                                var ng2 = input.readUnsignedByte() / 255;
                                var nb2 = input.readUnsignedByte() / 255;
                                switch (input.readByte()) {
                                    case CURVE_STEPPED:
                                        timeline.setStepped(frame);
                                        break;
                                    case CURVE_BEZIER:
                                        setBezier(input, timeline, bezier++, frame, 0, time, time2, r, nr, 1);
                                        setBezier(input, timeline, bezier++, frame, 1, time, time2, g, ng, 1);
                                        setBezier(input, timeline, bezier++, frame, 2, time, time2, b, nb, 1);
                                        setBezier(input, timeline, bezier++, frame, 3, time, time2, a, na, 1);
                                        setBezier(input, timeline, bezier++, frame, 4, time, time2, r2, nr2, 1);
                                        setBezier(input, timeline, bezier++, frame, 5, time, time2, g2, ng2, 1);
                                        setBezier(input, timeline, bezier++, frame, 6, time, time2, b2, nb2, 1);
                                }
                                time = time2;
                                r = nr;
                                g = ng;
                                b = nb;
                                a = na;
                                r2 = nr2;
                                g2 = ng2;
                                b2 = nb2;
                            }
                            timelines.push(timeline);
                            break;
                        }
                        case SLOT_RGB2: {
                            var bezierCount = input.readInt(true);
                            var timeline = new RGB2Timeline(frameCount, bezierCount, slotIndex);
                            var time = input.readFloat();
                            var r = input.readUnsignedByte() / 255;
                            var g = input.readUnsignedByte() / 255;
                            var b = input.readUnsignedByte() / 255;
                            var r2 = input.readUnsignedByte() / 255;
                            var g2 = input.readUnsignedByte() / 255;
                            var b2 = input.readUnsignedByte() / 255;
                            for (var frame = 0, bezier = 0;; frame++) {
                                timeline.setFrame(frame, time, r, g, b, r2, g2, b2);
                                if (frame == frameLast)
                                    break;
                                var time2 = input.readFloat();
                                var nr = input.readUnsignedByte() / 255;
                                var ng = input.readUnsignedByte() / 255;
                                var nb = input.readUnsignedByte() / 255;
                                var nr2 = input.readUnsignedByte() / 255;
                                var ng2 = input.readUnsignedByte() / 255;
                                var nb2 = input.readUnsignedByte() / 255;
                                switch (input.readByte()) {
                                    case CURVE_STEPPED:
                                        timeline.setStepped(frame);
                                        break;
                                    case CURVE_BEZIER:
                                        setBezier(input, timeline, bezier++, frame, 0, time, time2, r, nr, 1);
                                        setBezier(input, timeline, bezier++, frame, 1, time, time2, g, ng, 1);
                                        setBezier(input, timeline, bezier++, frame, 2, time, time2, b, nb, 1);
                                        setBezier(input, timeline, bezier++, frame, 3, time, time2, r2, nr2, 1);
                                        setBezier(input, timeline, bezier++, frame, 4, time, time2, g2, ng2, 1);
                                        setBezier(input, timeline, bezier++, frame, 5, time, time2, b2, nb2, 1);
                                }
                                time = time2;
                                r = nr;
                                g = ng;
                                b = nb;
                                r2 = nr2;
                                g2 = ng2;
                                b2 = nb2;
                            }
                            timelines.push(timeline);
                            break;
                        }
                        case SLOT_ALPHA: {
                            var timeline = new AlphaTimeline(frameCount, input.readInt(true), slotIndex);
                            var time = input.readFloat(), a = input.readUnsignedByte() / 255;
                            for (var frame = 0, bezier = 0;; frame++) {
                                timeline.setFrame(frame, time, a);
                                if (frame == frameLast)
                                    break;
                                var time2 = input.readFloat();
                                var a2 = input.readUnsignedByte() / 255;
                                switch (input.readByte()) {
                                    case CURVE_STEPPED:
                                        timeline.setStepped(frame);
                                        break;
                                    case CURVE_BEZIER:
                                        setBezier(input, timeline, bezier++, frame, 0, time, time2, a, a2, 1);
                                }
                                time = time2;
                                a = a2;
                            }
                            timelines.push(timeline);
                        }
                    }
                }
            }
            for (var i = 0, n = input.readInt(true); i < n; i++) {
                var boneIndex = input.readInt(true);
                for (var ii = 0, nn = input.readInt(true); ii < nn; ii++) {
                    var type = input.readByte(), frameCount = input.readInt(true);
                    if (type == BONE_INHERIT) {
                        var timeline = new InheritTimeline(frameCount, boneIndex);
                        for (var frame = 0; frame < frameCount; frame++) {
                            timeline.setFrame(frame, input.readFloat(), input.readByte());
                        }
                        timelines.push(timeline);
                        continue;
                    }
                    var bezierCount = input.readInt(true);
                    switch (type) {
                        case BONE_ROTATE:
                            timelines.push(readTimeline1(input, new RotateTimeline(frameCount, bezierCount, boneIndex), 1));
                            break;
                        case BONE_TRANSLATE:
                            timelines.push(readTimeline2(input, new TranslateTimeline(frameCount, bezierCount, boneIndex), scale));
                            break;
                        case BONE_TRANSLATEX:
                            timelines.push(readTimeline1(input, new TranslateXTimeline(frameCount, bezierCount, boneIndex), scale));
                            break;
                        case BONE_TRANSLATEY:
                            timelines.push(readTimeline1(input, new TranslateYTimeline(frameCount, bezierCount, boneIndex), scale));
                            break;
                        case BONE_SCALE:
                            timelines.push(readTimeline2(input, new ScaleTimeline(frameCount, bezierCount, boneIndex), 1));
                            break;
                        case BONE_SCALEX:
                            timelines.push(readTimeline1(input, new ScaleXTimeline(frameCount, bezierCount, boneIndex), 1));
                            break;
                        case BONE_SCALEY:
                            timelines.push(readTimeline1(input, new ScaleYTimeline(frameCount, bezierCount, boneIndex), 1));
                            break;
                        case BONE_SHEAR:
                            timelines.push(readTimeline2(input, new ShearTimeline(frameCount, bezierCount, boneIndex), 1));
                            break;
                        case BONE_SHEARX:
                            timelines.push(readTimeline1(input, new ShearXTimeline(frameCount, bezierCount, boneIndex), 1));
                            break;
                        case BONE_SHEARY:
                            timelines.push(readTimeline1(input, new ShearYTimeline(frameCount, bezierCount, boneIndex), 1));
                    }
                }
            }
            for (var i = 0, n = input.readInt(true); i < n; i++) {
                var index = input.readInt(true), frameCount = input.readInt(true), frameLast = frameCount - 1;
                var timeline = new IkConstraintTimeline(frameCount, input.readInt(true), index);
                var flags = input.readByte();
                var time = input.readFloat(), mix = (flags & 1) != 0 ? (flags & 2) != 0 ? input.readFloat() : 1 : 0;
                var softness = (flags & 4) != 0 ? input.readFloat() * scale : 0;
                for (var frame = 0, bezier = 0;; frame++) {
                    timeline.setFrame(frame, time, mix, softness, (flags & 8) != 0 ? 1 : -1, (flags & 16) != 0, (flags & 32) != 0);
                    if (frame == frameLast)
                        break;
                    flags = input.readByte();
                    var time2 = input.readFloat(), mix2 = (flags & 1) != 0 ? (flags & 2) != 0 ? input.readFloat() : 1 : 0;
                    var softness2 = (flags & 4) != 0 ? input.readFloat() * scale : 0;
                    if ((flags & 64) != 0) {
                        timeline.setStepped(frame);
                    }
                    else if ((flags & 128) != 0) {
                        setBezier(input, timeline, bezier++, frame, 0, time, time2, mix, mix2, 1);
                        setBezier(input, timeline, bezier++, frame, 1, time, time2, softness, softness2, scale);
                    }
                    time = time2;
                    mix = mix2;
                    softness = softness2;
                }
                timelines.push(timeline);
            }
            for (var i = 0, n = input.readInt(true); i < n; i++) {
                var index = input.readInt(true), frameCount = input.readInt(true), frameLast = frameCount - 1;
                var timeline = new TransformConstraintTimeline(frameCount, input.readInt(true), index);
                var time = input.readFloat(), mixRotate = input.readFloat(), mixX = input.readFloat(), mixY = input.readFloat(), mixScaleX = input.readFloat(), mixScaleY = input.readFloat(), mixShearY = input.readFloat();
                for (var frame = 0, bezier = 0;; frame++) {
                    timeline.setFrame(frame, time, mixRotate, mixX, mixY, mixScaleX, mixScaleY, mixShearY);
                    if (frame == frameLast)
                        break;
                    var time2 = input.readFloat(), mixRotate2 = input.readFloat(), mixX2 = input.readFloat(), mixY2 = input.readFloat(), mixScaleX2 = input.readFloat(), mixScaleY2 = input.readFloat(), mixShearY2 = input.readFloat();
                    switch (input.readByte()) {
                        case CURVE_STEPPED:
                            timeline.setStepped(frame);
                            break;
                        case CURVE_BEZIER:
                            setBezier(input, timeline, bezier++, frame, 0, time, time2, mixRotate, mixRotate2, 1);
                            setBezier(input, timeline, bezier++, frame, 1, time, time2, mixX, mixX2, 1);
                            setBezier(input, timeline, bezier++, frame, 2, time, time2, mixY, mixY2, 1);
                            setBezier(input, timeline, bezier++, frame, 3, time, time2, mixScaleX, mixScaleX2, 1);
                            setBezier(input, timeline, bezier++, frame, 4, time, time2, mixScaleY, mixScaleY2, 1);
                            setBezier(input, timeline, bezier++, frame, 5, time, time2, mixShearY, mixShearY2, 1);
                    }
                    time = time2;
                    mixRotate = mixRotate2;
                    mixX = mixX2;
                    mixY = mixY2;
                    mixScaleX = mixScaleX2;
                    mixScaleY = mixScaleY2;
                    mixShearY = mixShearY2;
                }
                timelines.push(timeline);
            }
            for (var i = 0, n = input.readInt(true); i < n; i++) {
                var index = input.readInt(true);
                var data = skeletonData.pathConstraints[index];
                for (var ii = 0, nn = input.readInt(true); ii < nn; ii++) {
                    var type = input.readByte(), frameCount = input.readInt(true), bezierCount = input.readInt(true);
                    switch (type) {
                        case PATH_POSITION:
                            timelines.push(readTimeline1(input, new PathConstraintPositionTimeline(frameCount, bezierCount, index), data.positionMode == 0 ? scale : 1));
                            break;
                        case PATH_SPACING:
                            timelines.push(readTimeline1(input, new PathConstraintSpacingTimeline(frameCount, bezierCount, index), data.spacingMode == 0 || data.spacingMode == 1 ? scale : 1));
                            break;
                        case PATH_MIX:
                            var timeline = new PathConstraintMixTimeline(frameCount, bezierCount, index);
                            var time = input.readFloat(), mixRotate = input.readFloat(), mixX = input.readFloat(), mixY = input.readFloat();
                            for (var frame = 0, bezier = 0, frameLast = timeline.getFrameCount() - 1;; frame++) {
                                timeline.setFrame(frame, time, mixRotate, mixX, mixY);
                                if (frame == frameLast)
                                    break;
                                var time2 = input.readFloat(), mixRotate2 = input.readFloat(), mixX2 = input.readFloat(), mixY2 = input.readFloat();
                                switch (input.readByte()) {
                                    case CURVE_STEPPED:
                                        timeline.setStepped(frame);
                                        break;
                                    case CURVE_BEZIER:
                                        setBezier(input, timeline, bezier++, frame, 0, time, time2, mixRotate, mixRotate2, 1);
                                        setBezier(input, timeline, bezier++, frame, 1, time, time2, mixX, mixX2, 1);
                                        setBezier(input, timeline, bezier++, frame, 2, time, time2, mixY, mixY2, 1);
                                }
                                time = time2;
                                mixRotate = mixRotate2;
                                mixX = mixX2;
                                mixY = mixY2;
                            }
                            timelines.push(timeline);
                    }
                }
            }
            for (var i = 0, n = input.readInt(true); i < n; i++) {
                var index = input.readInt(true) - 1;
                for (var ii = 0, nn = input.readInt(true); ii < nn; ii++) {
                    var type = input.readByte(), frameCount = input.readInt(true);
                    if (type == PHYSICS_RESET) {
                        var timeline = new PhysicsConstraintResetTimeline(frameCount, index);
                        for (var frame = 0; frame < frameCount; frame++)
                            timeline.setFrame(frame, input.readFloat());
                        timelines.push(timeline);
                        continue;
                    }
                    var bezierCount = input.readInt(true);
                    switch (type) {
                        case PHYSICS_INERTIA:
                            timelines.push(readTimeline1(input, new PhysicsConstraintInertiaTimeline(frameCount, bezierCount, index), 1));
                            break;
                        case PHYSICS_STRENGTH:
                            timelines.push(readTimeline1(input, new PhysicsConstraintStrengthTimeline(frameCount, bezierCount, index), 1));
                            break;
                        case PHYSICS_DAMPING:
                            timelines.push(readTimeline1(input, new PhysicsConstraintDampingTimeline(frameCount, bezierCount, index), 1));
                            break;
                        case PHYSICS_MASS:
                            timelines.push(readTimeline1(input, new PhysicsConstraintMassTimeline(frameCount, bezierCount, index), 1));
                            break;
                        case PHYSICS_WIND:
                            timelines.push(readTimeline1(input, new PhysicsConstraintWindTimeline(frameCount, bezierCount, index), 1));
                            break;
                        case PHYSICS_GRAVITY:
                            timelines.push(readTimeline1(input, new PhysicsConstraintGravityTimeline(frameCount, bezierCount, index), 1));
                            break;
                        case PHYSICS_MIX:
                            timelines.push(readTimeline1(input, new PhysicsConstraintMixTimeline(frameCount, bezierCount, index), 1));
                    }
                }
            }
            for (var i = 0, n = input.readInt(true); i < n; i++) {
                var skin = skeletonData.skins[input.readInt(true)];
                for (var ii = 0, nn = input.readInt(true); ii < nn; ii++) {
                    var slotIndex = input.readInt(true);
                    for (var iii = 0, nnn = input.readInt(true); iii < nnn; iii++) {
                        var attachmentName = input.readStringRef();
                        if (!attachmentName)
                            throw new Error("attachmentName must not be null.");
                        var attachment = skin.getAttachment(slotIndex, attachmentName);
                        var timelineType = input.readByte();
                        var frameCount = input.readInt(true);
                        var frameLast = frameCount - 1;
                        switch (timelineType) {
                            case ATTACHMENT_DEFORM: {
                                var vertexAttachment = attachment;
                                var weighted = vertexAttachment.bones;
                                var vertices = vertexAttachment.vertices;
                                var deformLength = weighted ? vertices.length / 3 * 2 : vertices.length;
                                var bezierCount = input.readInt(true);
                                var timeline = new DeformTimeline(frameCount, bezierCount, slotIndex, vertexAttachment);
                                var time = input.readFloat();
                                for (var frame = 0, bezier = 0;; frame++) {
                                    var deform = void 0;
                                    var end = input.readInt(true);
                                    if (end == 0)
                                        deform = weighted ? Utils.newFloatArray(deformLength) : vertices;
                                    else {
                                        deform = Utils.newFloatArray(deformLength);
                                        var start = input.readInt(true);
                                        end += start;
                                        if (scale == 1) {
                                            for (var v = start; v < end; v++)
                                                deform[v] = input.readFloat();
                                        }
                                        else {
                                            for (var v = start; v < end; v++)
                                                deform[v] = input.readFloat() * scale;
                                        }
                                        if (!weighted) {
                                            for (var v = 0, vn = deform.length; v < vn; v++)
                                                deform[v] += vertices[v];
                                        }
                                    }
                                    timeline.setFrame(frame, time, deform);
                                    if (frame == frameLast)
                                        break;
                                    var time2 = input.readFloat();
                                    switch (input.readByte()) {
                                        case CURVE_STEPPED:
                                            timeline.setStepped(frame);
                                            break;
                                        case CURVE_BEZIER:
                                            setBezier(input, timeline, bezier++, frame, 0, time, time2, 0, 1, 1);
                                    }
                                    time = time2;
                                }
                                timelines.push(timeline);
                                break;
                            }
                            case ATTACHMENT_SEQUENCE: {
                                var timeline = new SequenceTimeline(frameCount, slotIndex, attachment);
                                for (var frame = 0; frame < frameCount; frame++) {
                                    var time = input.readFloat();
                                    var modeAndIndex = input.readInt32();
                                    timeline.setFrame(frame, time, SequenceModeValues[modeAndIndex & 15], modeAndIndex >> 4, input.readFloat());
                                }
                                timelines.push(timeline);
                                break;
                            }
                        }
                    }
                }
            }
            var drawOrderCount = input.readInt(true);
            if (drawOrderCount > 0) {
                var timeline = new DrawOrderTimeline(drawOrderCount);
                var slotCount = skeletonData.slots.length;
                for (var i = 0; i < drawOrderCount; i++) {
                    var time = input.readFloat();
                    var offsetCount = input.readInt(true);
                    var drawOrder = Utils.newArray(slotCount, 0);
                    for (var ii = slotCount - 1; ii >= 0; ii--)
                        drawOrder[ii] = -1;
                    var unchanged = Utils.newArray(slotCount - offsetCount, 0);
                    var originalIndex = 0, unchangedIndex = 0;
                    for (var ii = 0; ii < offsetCount; ii++) {
                        var slotIndex = input.readInt(true);
                        while (originalIndex != slotIndex)
                            unchanged[unchangedIndex++] = originalIndex++;
                        drawOrder[originalIndex + input.readInt(true)] = originalIndex++;
                    }
                    while (originalIndex < slotCount)
                        unchanged[unchangedIndex++] = originalIndex++;
                    for (var ii = slotCount - 1; ii >= 0; ii--)
                        if (drawOrder[ii] == -1)
                            drawOrder[ii] = unchanged[--unchangedIndex];
                    timeline.setFrame(i, time, drawOrder);
                }
                timelines.push(timeline);
            }
            var eventCount = input.readInt(true);
            if (eventCount > 0) {
                var timeline = new EventTimeline(eventCount);
                for (var i = 0; i < eventCount; i++) {
                    var time = input.readFloat();
                    var eventData = skeletonData.events[input.readInt(true)];
                    var event_5 = new Event(time, eventData);
                    event_5.intValue = input.readInt(false);
                    event_5.floatValue = input.readFloat();
                    event_5.stringValue = input.readString();
                    if (event_5.stringValue == null)
                        event_5.stringValue = eventData.stringValue;
                    if (event_5.data.audioPath) {
                        event_5.volume = input.readFloat();
                        event_5.balance = input.readFloat();
                    }
                    timeline.setFrame(i, event_5);
                }
                timelines.push(timeline);
            }
            var duration = 0;
            for (var i = 0, n = timelines.length; i < n; i++)
                duration = Math.max(duration, timelines[i].getDuration());
            return new Animation(name, timelines, duration);
        };
        return class_62;
    }());
    var BinaryInput = (function () {
        function BinaryInput(data, strings, index, buffer) {
            if (strings === void 0) { strings = new Array(); }
            if (index === void 0) { index = 0; }
            if (buffer === void 0) { buffer = new DataView(data instanceof ArrayBuffer ? data : data.buffer); }
            this.strings = strings;
            this.index = index;
            this.buffer = buffer;
        }
        BinaryInput.prototype.readByte = function () {
            return this.buffer.getInt8(this.index++);
        };
        BinaryInput.prototype.readUnsignedByte = function () {
            return this.buffer.getUint8(this.index++);
        };
        BinaryInput.prototype.readShort = function () {
            var value = this.buffer.getInt16(this.index);
            this.index += 2;
            return value;
        };
        BinaryInput.prototype.readInt32 = function () {
            var value = this.buffer.getInt32(this.index);
            this.index += 4;
            return value;
        };
        BinaryInput.prototype.readInt = function (optimizePositive) {
            var b = this.readByte();
            var result = b & 127;
            if ((b & 128) != 0) {
                b = this.readByte();
                result |= (b & 127) << 7;
                if ((b & 128) != 0) {
                    b = this.readByte();
                    result |= (b & 127) << 14;
                    if ((b & 128) != 0) {
                        b = this.readByte();
                        result |= (b & 127) << 21;
                        if ((b & 128) != 0) {
                            b = this.readByte();
                            result |= (b & 127) << 28;
                        }
                    }
                }
            }
            return optimizePositive ? result : result >>> 1 ^ -(result & 1);
        };
        BinaryInput.prototype.readStringRef = function () {
            var index = this.readInt(true);
            return index == 0 ? null : this.strings[index - 1];
        };
        BinaryInput.prototype.readString = function () {
            var byteCount = this.readInt(true);
            switch (byteCount) {
                case 0:
                    return null;
                case 1:
                    return "";
            }
            byteCount--;
            var chars = "";
            var charCount = 0;
            for (var i = 0; i < byteCount;) {
                var b = this.readUnsignedByte();
                switch (b >> 4) {
                    case 12:
                    case 13:
                        chars += String.fromCharCode((b & 31) << 6 | this.readByte() & 63);
                        i += 2;
                        break;
                    case 14:
                        chars += String.fromCharCode((b & 15) << 12 | (this.readByte() & 63) << 6 | this.readByte() & 63);
                        i += 3;
                        break;
                    default:
                        chars += String.fromCharCode(b);
                        i++;
                }
            }
            return chars;
        };
        BinaryInput.prototype.readFloat = function () {
            var value = this.buffer.getFloat32(this.index);
            this.index += 4;
            return value;
        };
        BinaryInput.prototype.readBoolean = function () {
            return this.readByte() != 0;
        };
        return BinaryInput;
    }());
    var LinkedMesh = (function () {
        function class_63(mesh, skinIndex, slotIndex, parent, inheritDeform) {
            this.mesh = mesh;
            this.skinIndex = skinIndex;
            this.slotIndex = slotIndex;
            this.parent = parent;
            this.inheritTimeline = inheritDeform;
        }
        return class_63;
    }());
    var Vertices = (function () {
        function Vertices(bones, vertices, length) {
            if (bones === void 0) { bones = null; }
            if (vertices === void 0) { vertices = null; }
            if (length === void 0) { length = 0; }
            this.bones = bones;
            this.vertices = vertices;
            this.length = length;
        }
        return Vertices;
    }());
    function readTimeline1(input, timeline, scale) {
        var time = input.readFloat(), value = input.readFloat() * scale;
        for (var frame = 0, bezier = 0, frameLast = timeline.getFrameCount() - 1;; frame++) {
            timeline.setFrame(frame, time, value);
            if (frame == frameLast)
                break;
            var time2 = input.readFloat(), value2 = input.readFloat() * scale;
            switch (input.readByte()) {
                case CURVE_STEPPED:
                    timeline.setStepped(frame);
                    break;
                case CURVE_BEZIER:
                    setBezier(input, timeline, bezier++, frame, 0, time, time2, value, value2, scale);
            }
            time = time2;
            value = value2;
        }
        return timeline;
    }
    function readTimeline2(input, timeline, scale) {
        var time = input.readFloat(), value1 = input.readFloat() * scale, value2 = input.readFloat() * scale;
        for (var frame = 0, bezier = 0, frameLast = timeline.getFrameCount() - 1;; frame++) {
            timeline.setFrame(frame, time, value1, value2);
            if (frame == frameLast)
                break;
            var time2 = input.readFloat(), nvalue1 = input.readFloat() * scale, nvalue2 = input.readFloat() * scale;
            switch (input.readByte()) {
                case CURVE_STEPPED:
                    timeline.setStepped(frame);
                    break;
                case CURVE_BEZIER:
                    setBezier(input, timeline, bezier++, frame, 0, time, time2, value1, nvalue1, scale);
                    setBezier(input, timeline, bezier++, frame, 1, time, time2, value2, nvalue2, scale);
            }
            time = time2;
            value1 = nvalue1;
            value2 = nvalue2;
        }
        return timeline;
    }
    function setBezier(input, timeline, bezier, frame, value, time1, time2, value1, value2, scale) {
        timeline.setBezier(bezier, frame, value, time1, value1, input.readFloat(), input.readFloat() * scale, input.readFloat(), input.readFloat() * scale, time2, value2);
    }
    var BONE_ROTATE = 0;
    var BONE_TRANSLATE = 1;
    var BONE_TRANSLATEX = 2;
    var BONE_TRANSLATEY = 3;
    var BONE_SCALE = 4;
    var BONE_SCALEX = 5;
    var BONE_SCALEY = 6;
    var BONE_SHEAR = 7;
    var BONE_SHEARX = 8;
    var BONE_SHEARY = 9;
    var BONE_INHERIT = 10;
    var SLOT_ATTACHMENT = 0;
    var SLOT_RGBA = 1;
    var SLOT_RGB = 2;
    var SLOT_RGBA2 = 3;
    var SLOT_RGB2 = 4;
    var SLOT_ALPHA = 5;
    var ATTACHMENT_DEFORM = 0;
    var ATTACHMENT_SEQUENCE = 1;
    var PATH_POSITION = 0;
    var PATH_SPACING = 1;
    var PATH_MIX = 2;
    var PHYSICS_INERTIA = 0;
    var PHYSICS_STRENGTH = 1;
    var PHYSICS_DAMPING = 2;
    var PHYSICS_MASS = 4;
    var PHYSICS_WIND = 5;
    var PHYSICS_GRAVITY = 6;
    var PHYSICS_MIX = 7;
    var PHYSICS_RESET = 8;
    var CURVE_STEPPED = 1;
    var CURVE_BEZIER = 2;
    var SkeletonBounds = (function () {
        function class_64() {
            this.minX = 0;
            this.minY = 0;
            this.maxX = 0;
            this.maxY = 0;
            this.boundingBoxes = new Array();
            this.polygons = new Array();
            this.polygonPool = new Pool(function () {
                return Utils.newFloatArray(16);
            });
        }
        class_64.prototype.update = function (skeleton, updateAabb) {
            if (!skeleton)
                throw new Error("skeleton cannot be null.");
            var boundingBoxes = this.boundingBoxes;
            var polygons = this.polygons;
            var polygonPool = this.polygonPool;
            var slots = skeleton.slots;
            var slotCount = slots.length;
            boundingBoxes.length = 0;
            polygonPool.freeAll(polygons);
            polygons.length = 0;
            for (var i = 0; i < slotCount; i++) {
                var slot = slots[i];
                if (!slot.bone.active)
                    continue;
                var attachment = slot.getAttachment();
                if (attachment instanceof BoundingBoxAttachment) {
                    var boundingBox = attachment;
                    boundingBoxes.push(boundingBox);
                    var polygon = polygonPool.obtain();
                    if (polygon.length != boundingBox.worldVerticesLength) {
                        polygon = Utils.newFloatArray(boundingBox.worldVerticesLength);
                    }
                    polygons.push(polygon);
                    boundingBox.computeWorldVertices(slot, 0, boundingBox.worldVerticesLength, polygon, 0, 2);
                }
            }
            if (updateAabb) {
                this.aabbCompute();
            }
            else {
                this.minX = Number.POSITIVE_INFINITY;
                this.minY = Number.POSITIVE_INFINITY;
                this.maxX = Number.NEGATIVE_INFINITY;
                this.maxY = Number.NEGATIVE_INFINITY;
            }
        };
        class_64.prototype.aabbCompute = function () {
            var minX = Number.POSITIVE_INFINITY, minY = Number.POSITIVE_INFINITY, maxX = Number.NEGATIVE_INFINITY, maxY = Number.NEGATIVE_INFINITY;
            var polygons = this.polygons;
            for (var i = 0, n = polygons.length; i < n; i++) {
                var polygon = polygons[i];
                var vertices = polygon;
                for (var ii = 0, nn = polygon.length; ii < nn; ii += 2) {
                    var x = vertices[ii];
                    var y = vertices[ii + 1];
                    minX = Math.min(minX, x);
                    minY = Math.min(minY, y);
                    maxX = Math.max(maxX, x);
                    maxY = Math.max(maxY, y);
                }
            }
            this.minX = minX;
            this.minY = minY;
            this.maxX = maxX;
            this.maxY = maxY;
        };
        class_64.prototype.aabbContainsPoint = function (x, y) {
            return x >= this.minX && x <= this.maxX && y >= this.minY && y <= this.maxY;
        };
        class_64.prototype.aabbIntersectsSegment = function (x1, y1, x2, y2) {
            var minX = this.minX;
            var minY = this.minY;
            var maxX = this.maxX;
            var maxY = this.maxY;
            if (x1 <= minX && x2 <= minX || y1 <= minY && y2 <= minY || x1 >= maxX && x2 >= maxX || y1 >= maxY && y2 >= maxY)
                return false;
            var m = (y2 - y1) / (x2 - x1);
            var y = m * (minX - x1) + y1;
            if (y > minY && y < maxY)
                return true;
            y = m * (maxX - x1) + y1;
            if (y > minY && y < maxY)
                return true;
            var x = (minY - y1) / m + x1;
            if (x > minX && x < maxX)
                return true;
            x = (maxY - y1) / m + x1;
            if (x > minX && x < maxX)
                return true;
            return false;
        };
        class_64.prototype.aabbIntersectsSkeleton = function (bounds) {
            return this.minX < bounds.maxX && this.maxX > bounds.minX && this.minY < bounds.maxY && this.maxY > bounds.minY;
        };
        class_64.prototype.containsPoint = function (x, y) {
            var polygons = this.polygons;
            for (var i = 0, n = polygons.length; i < n; i++)
                if (this.containsPointPolygon(polygons[i], x, y))
                    return this.boundingBoxes[i];
            return null;
        };
        class_64.prototype.containsPointPolygon = function (polygon, x, y) {
            var vertices = polygon;
            var nn = polygon.length;
            var prevIndex = nn - 2;
            var inside = false;
            for (var ii = 0; ii < nn; ii += 2) {
                var vertexY = vertices[ii + 1];
                var prevY = vertices[prevIndex + 1];
                if (vertexY < y && prevY >= y || prevY < y && vertexY >= y) {
                    var vertexX = vertices[ii];
                    if (vertexX + (y - vertexY) / (prevY - vertexY) * (vertices[prevIndex] - vertexX) < x)
                        inside = !inside;
                }
                prevIndex = ii;
            }
            return inside;
        };
        class_64.prototype.intersectsSegment = function (x1, y1, x2, y2) {
            var polygons = this.polygons;
            for (var i = 0, n = polygons.length; i < n; i++)
                if (this.intersectsSegmentPolygon(polygons[i], x1, y1, x2, y2))
                    return this.boundingBoxes[i];
            return null;
        };
        class_64.prototype.intersectsSegmentPolygon = function (polygon, x1, y1, x2, y2) {
            var vertices = polygon;
            var nn = polygon.length;
            var width12 = x1 - x2, height12 = y1 - y2;
            var det1 = x1 * y2 - y1 * x2;
            var x3 = vertices[nn - 2], y3 = vertices[nn - 1];
            for (var ii = 0; ii < nn; ii += 2) {
                var x4 = vertices[ii], y4 = vertices[ii + 1];
                var det2 = x3 * y4 - y3 * x4;
                var width34 = x3 - x4, height34 = y3 - y4;
                var det3 = width12 * height34 - height12 * width34;
                var x = (det1 * width34 - width12 * det2) / det3;
                if ((x >= x3 && x <= x4 || x >= x4 && x <= x3) && (x >= x1 && x <= x2 || x >= x2 && x <= x1)) {
                    var y = (det1 * height34 - height12 * det2) / det3;
                    if ((y >= y3 && y <= y4 || y >= y4 && y <= y3) && (y >= y1 && y <= y2 || y >= y2 && y <= y1))
                        return true;
                }
                x3 = x4;
                y3 = y4;
            }
            return false;
        };
        class_64.prototype.getPolygon = function (boundingBox) {
            if (!boundingBox)
                throw new Error("boundingBox cannot be null.");
            var index = this.boundingBoxes.indexOf(boundingBox);
            return index == -1 ? null : this.polygons[index];
        };
        class_64.prototype.getWidth = function () {
            return this.maxX - this.minX;
        };
        class_64.prototype.getHeight = function () {
            return this.maxY - this.minY;
        };
        return class_64;
    }());
    var Triangulator = (function () {
        function _Triangulator() {
            this.convexPolygons = new Array();
            this.convexPolygonsIndices = new Array();
            this.indicesArray = new Array();
            this.isConcaveArray = new Array();
            this.triangles = new Array();
            this.polygonPool = new Pool(function () {
                return new Array();
            });
            this.polygonIndicesPool = new Pool(function () {
                return new Array();
            });
        }
        _Triangulator.prototype.triangulate = function (verticesArray) {
            var vertices = verticesArray;
            var vertexCount = verticesArray.length >> 1;
            var indices = this.indicesArray;
            indices.length = 0;
            for (var i = 0; i < vertexCount; i++)
                indices[i] = i;
            var isConcave = this.isConcaveArray;
            isConcave.length = 0;
            for (var i = 0, n = vertexCount; i < n; ++i)
                isConcave[i] = _Triangulator.isConcave(i, vertexCount, vertices, indices);
            var triangles = this.triangles;
            triangles.length = 0;
            while (vertexCount > 3) {
                var previous = vertexCount - 1, i = 0, next = 1;
                while (true) {
                    outer: if (!isConcave[i]) {
                        var p1 = indices[previous] << 1, p2 = indices[i] << 1, p3 = indices[next] << 1;
                        var p1x = vertices[p1], p1y = vertices[p1 + 1];
                        var p2x = vertices[p2], p2y = vertices[p2 + 1];
                        var p3x = vertices[p3], p3y = vertices[p3 + 1];
                        for (var ii = (next + 1) % vertexCount; ii != previous; ii = (ii + 1) % vertexCount) {
                            if (!isConcave[ii])
                                continue;
                            var v = indices[ii] << 1;
                            var vx = vertices[v], vy = vertices[v + 1];
                            if (_Triangulator.positiveArea(p3x, p3y, p1x, p1y, vx, vy)) {
                                if (_Triangulator.positiveArea(p1x, p1y, p2x, p2y, vx, vy)) {
                                    if (_Triangulator.positiveArea(p2x, p2y, p3x, p3y, vx, vy))
                                        break outer;
                                }
                            }
                        }
                        break;
                    }
                    if (next == 0) {
                        do {
                            if (!isConcave[i])
                                break;
                            i--;
                        } while (i > 0);
                        break;
                    }
                    previous = i;
                    i = next;
                    next = (next + 1) % vertexCount;
                }
                triangles.push(indices[(vertexCount + i - 1) % vertexCount]);
                triangles.push(indices[i]);
                triangles.push(indices[(i + 1) % vertexCount]);
                indices.splice(i, 1);
                isConcave.splice(i, 1);
                vertexCount--;
                var previousIndex = (vertexCount + i - 1) % vertexCount;
                var nextIndex = i == vertexCount ? 0 : i;
                isConcave[previousIndex] = _Triangulator.isConcave(previousIndex, vertexCount, vertices, indices);
                isConcave[nextIndex] = _Triangulator.isConcave(nextIndex, vertexCount, vertices, indices);
            }
            if (vertexCount == 3) {
                triangles.push(indices[2]);
                triangles.push(indices[0]);
                triangles.push(indices[1]);
            }
            return triangles;
        };
        _Triangulator.prototype.decompose = function (verticesArray, triangles) {
            var vertices = verticesArray;
            var convexPolygons = this.convexPolygons;
            this.polygonPool.freeAll(convexPolygons);
            convexPolygons.length = 0;
            var convexPolygonsIndices = this.convexPolygonsIndices;
            this.polygonIndicesPool.freeAll(convexPolygonsIndices);
            convexPolygonsIndices.length = 0;
            var polygonIndices = this.polygonIndicesPool.obtain();
            polygonIndices.length = 0;
            var polygon = this.polygonPool.obtain();
            polygon.length = 0;
            var fanBaseIndex = -1, lastWinding = 0;
            for (var i = 0, n = triangles.length; i < n; i += 3) {
                var t1 = triangles[i] << 1, t2 = triangles[i + 1] << 1, t3 = triangles[i + 2] << 1;
                var x1 = vertices[t1], y1 = vertices[t1 + 1];
                var x2 = vertices[t2], y2 = vertices[t2 + 1];
                var x3 = vertices[t3], y3 = vertices[t3 + 1];
                var merged = false;
                if (fanBaseIndex == t1) {
                    var o = polygon.length - 4;
                    var winding1 = _Triangulator.winding(polygon[o], polygon[o + 1], polygon[o + 2], polygon[o + 3], x3, y3);
                    var winding2 = _Triangulator.winding(x3, y3, polygon[0], polygon[1], polygon[2], polygon[3]);
                    if (winding1 == lastWinding && winding2 == lastWinding) {
                        polygon.push(x3);
                        polygon.push(y3);
                        polygonIndices.push(t3);
                        merged = true;
                    }
                }
                if (!merged) {
                    if (polygon.length > 0) {
                        convexPolygons.push(polygon);
                        convexPolygonsIndices.push(polygonIndices);
                    }
                    else {
                        this.polygonPool.free(polygon);
                        this.polygonIndicesPool.free(polygonIndices);
                    }
                    polygon = this.polygonPool.obtain();
                    polygon.length = 0;
                    polygon.push(x1);
                    polygon.push(y1);
                    polygon.push(x2);
                    polygon.push(y2);
                    polygon.push(x3);
                    polygon.push(y3);
                    polygonIndices = this.polygonIndicesPool.obtain();
                    polygonIndices.length = 0;
                    polygonIndices.push(t1);
                    polygonIndices.push(t2);
                    polygonIndices.push(t3);
                    lastWinding = _Triangulator.winding(x1, y1, x2, y2, x3, y3);
                    fanBaseIndex = t1;
                }
            }
            if (polygon.length > 0) {
                convexPolygons.push(polygon);
                convexPolygonsIndices.push(polygonIndices);
            }
            for (var i = 0, n = convexPolygons.length; i < n; i++) {
                polygonIndices = convexPolygonsIndices[i];
                if (polygonIndices.length == 0)
                    continue;
                var firstIndex = polygonIndices[0];
                var lastIndex = polygonIndices[polygonIndices.length - 1];
                polygon = convexPolygons[i];
                var o = polygon.length - 4;
                var prevPrevX = polygon[o], prevPrevY = polygon[o + 1];
                var prevX = polygon[o + 2], prevY = polygon[o + 3];
                var firstX = polygon[0], firstY = polygon[1];
                var secondX = polygon[2], secondY = polygon[3];
                var winding = _Triangulator.winding(prevPrevX, prevPrevY, prevX, prevY, firstX, firstY);
                for (var ii = 0; ii < n; ii++) {
                    if (ii == i)
                        continue;
                    var otherIndices = convexPolygonsIndices[ii];
                    if (otherIndices.length != 3)
                        continue;
                    var otherFirstIndex = otherIndices[0];
                    var otherSecondIndex = otherIndices[1];
                    var otherLastIndex = otherIndices[2];
                    var otherPoly = convexPolygons[ii];
                    var x3 = otherPoly[otherPoly.length - 2], y3 = otherPoly[otherPoly.length - 1];
                    if (otherFirstIndex != firstIndex || otherSecondIndex != lastIndex)
                        continue;
                    var winding1 = _Triangulator.winding(prevPrevX, prevPrevY, prevX, prevY, x3, y3);
                    var winding2 = _Triangulator.winding(x3, y3, firstX, firstY, secondX, secondY);
                    if (winding1 == winding && winding2 == winding) {
                        otherPoly.length = 0;
                        otherIndices.length = 0;
                        polygon.push(x3);
                        polygon.push(y3);
                        polygonIndices.push(otherLastIndex);
                        prevPrevX = prevX;
                        prevPrevY = prevY;
                        prevX = x3;
                        prevY = y3;
                        ii = 0;
                    }
                }
            }
            for (var i = convexPolygons.length - 1; i >= 0; i--) {
                polygon = convexPolygons[i];
                if (polygon.length == 0) {
                    convexPolygons.splice(i, 1);
                    this.polygonPool.free(polygon);
                    polygonIndices = convexPolygonsIndices[i];
                    convexPolygonsIndices.splice(i, 1);
                    this.polygonIndicesPool.free(polygonIndices);
                }
            }
            return convexPolygons;
        };
        _Triangulator.isConcave = function (index, vertexCount, vertices, indices) {
            var previous = indices[(vertexCount + index - 1) % vertexCount] << 1;
            var current = indices[index] << 1;
            var next = indices[(index + 1) % vertexCount] << 1;
            return !this.positiveArea(vertices[previous], vertices[previous + 1], vertices[current], vertices[current + 1], vertices[next], vertices[next + 1]);
        };
        _Triangulator.positiveArea = function (p1x, p1y, p2x, p2y, p3x, p3y) {
            return p1x * (p3y - p2y) + p2x * (p1y - p3y) + p3x * (p2y - p1y) >= 0;
        };
        _Triangulator.winding = function (p1x, p1y, p2x, p2y, p3x, p3y) {
            var px = p2x - p1x, py = p2y - p1y;
            return p3x * py - p3y * px + px * p1y - p1x * py >= 0 ? 1 : -1;
        };
        return _Triangulator;
    }());
    var SkeletonClipping = (function () {
        function _SkeletonClipping() {
            this.triangulator = new Triangulator();
            this.clippingPolygon = new Array();
            this.clipOutput = new Array();
            this.clippedVertices = new Array();
            this.clippedUVs = new Array();
            this.clippedTriangles = new Array();
            this.scratch = new Array();
            this.clipAttachment = null;
            this.clippingPolygons = null;
        }
        _SkeletonClipping.prototype.clipStart = function (slot, clip) {
            if (this.clipAttachment)
                return 0;
            this.clipAttachment = clip;
            var n = clip.worldVerticesLength;
            var vertices = Utils.setArraySize(this.clippingPolygon, n);
            clip.computeWorldVertices(slot, 0, n, vertices, 0, 2);
            var clippingPolygon = this.clippingPolygon;
            _SkeletonClipping.makeClockwise(clippingPolygon);
            var clippingPolygons = this.clippingPolygons = this.triangulator.decompose(clippingPolygon, this.triangulator.triangulate(clippingPolygon));
            for (var i = 0, n2 = clippingPolygons.length; i < n2; i++) {
                var polygon = clippingPolygons[i];
                _SkeletonClipping.makeClockwise(polygon);
                polygon.push(polygon[0]);
                polygon.push(polygon[1]);
            }
            return clippingPolygons.length;
        };
        _SkeletonClipping.prototype.clipEndWithSlot = function (slot) {
            if (this.clipAttachment && this.clipAttachment.endSlot == slot.data)
                this.clipEnd();
        };
        _SkeletonClipping.prototype.clipEnd = function () {
            if (!this.clipAttachment)
                return;
            this.clipAttachment = null;
            this.clippingPolygons = null;
            this.clippedVertices.length = 0;
            this.clippedTriangles.length = 0;
            this.clippingPolygon.length = 0;
        };
        _SkeletonClipping.prototype.isClipping = function () {
            return this.clipAttachment != null;
        };
        _SkeletonClipping.prototype.clipTriangles = function (vertices, verticesLengthOrTriangles, trianglesOrTrianglesLength, trianglesLengthOrUvs, uvsOrLight, lightOrDark, darkOrTwoColor, twoColorParam) {
            var triangles;
            var trianglesLength;
            var uvs;
            var light;
            var dark;
            var twoColor;
            if (typeof verticesLengthOrTriangles === "number") {
                triangles = trianglesOrTrianglesLength;
                trianglesLength = trianglesLengthOrUvs;
                uvs = uvsOrLight;
                light = lightOrDark;
                dark = darkOrTwoColor;
                twoColor = twoColorParam;
            }
            else {
                triangles = verticesLengthOrTriangles;
                trianglesLength = trianglesOrTrianglesLength;
                uvs = trianglesLengthOrUvs;
                light = uvsOrLight;
                dark = lightOrDark;
                twoColor = darkOrTwoColor;
            }
            if (uvs && light && dark && typeof twoColor === "boolean")
                this.clipTrianglesRender(vertices, triangles, trianglesLength, uvs, light, dark, twoColor);
            else
                this.clipTrianglesNoRender(vertices, triangles, trianglesLength);
        };
        _SkeletonClipping.prototype.clipTrianglesNoRender = function (vertices, triangles, trianglesLength) {
            var clipOutput = this.clipOutput, clippedVertices = this.clippedVertices;
            var clippedTriangles = this.clippedTriangles;
            var polygons = this.clippingPolygons;
            var polygonsCount = polygons.length;
            var index = 0;
            clippedVertices.length = 0;
            clippedTriangles.length = 0;
            for (var i = 0; i < trianglesLength; i += 3) {
                var vertexOffset = triangles[i] << 1;
                var x1 = vertices[vertexOffset], y1 = vertices[vertexOffset + 1];
                vertexOffset = triangles[i + 1] << 1;
                var x2 = vertices[vertexOffset], y2 = vertices[vertexOffset + 1];
                vertexOffset = triangles[i + 2] << 1;
                var x3 = vertices[vertexOffset], y3 = vertices[vertexOffset + 1];
                for (var p = 0; p < polygonsCount; p++) {
                    var s = clippedVertices.length;
                    if (this.clip(x1, y1, x2, y2, x3, y3, polygons[p], clipOutput)) {
                        var clipOutputLength = clipOutput.length;
                        if (clipOutputLength == 0)
                            continue;
                        var clipOutputCount = clipOutputLength >> 1;
                        var clipOutputItems = this.clipOutput;
                        var clippedVerticesItems = Utils.setArraySize(clippedVertices, s + clipOutputCount * 2);
                        for (var ii = 0; ii < clipOutputLength; ii += 2, s += 2) {
                            var x = clipOutputItems[ii], y = clipOutputItems[ii + 1];
                            clippedVerticesItems[s] = x;
                            clippedVerticesItems[s + 1] = y;
                        }
                        s = clippedTriangles.length;
                        var clippedTrianglesItems = Utils.setArraySize(clippedTriangles, s + 3 * (clipOutputCount - 2));
                        clipOutputCount--;
                        for (var ii = 1; ii < clipOutputCount; ii++, s += 3) {
                            clippedTrianglesItems[s] = index;
                            clippedTrianglesItems[s + 1] = index + ii;
                            clippedTrianglesItems[s + 2] = index + ii + 1;
                        }
                        index += clipOutputCount + 1;
                    }
                    else {
                        var clippedVerticesItems = Utils.setArraySize(clippedVertices, s + 3 * 2);
                        clippedVerticesItems[s] = x1;
                        clippedVerticesItems[s + 1] = y1;
                        clippedVerticesItems[s + 2] = x2;
                        clippedVerticesItems[s + 3] = y2;
                        clippedVerticesItems[s + 4] = x3;
                        clippedVerticesItems[s + 5] = y3;
                        s = clippedTriangles.length;
                        var clippedTrianglesItems = Utils.setArraySize(clippedTriangles, s + 3);
                        clippedTrianglesItems[s] = index;
                        clippedTrianglesItems[s + 1] = index + 1;
                        clippedTrianglesItems[s + 2] = index + 2;
                        index += 3;
                        break;
                    }
                }
            }
        };
        _SkeletonClipping.prototype.clipTrianglesRender = function (vertices, triangles, trianglesLength, uvs, light, dark, twoColor) {
            var clipOutput = this.clipOutput, clippedVertices = this.clippedVertices;
            var clippedTriangles = this.clippedTriangles;
            var polygons = this.clippingPolygons;
            var polygonsCount = polygons.length;
            var vertexSize = twoColor ? 12 : 8;
            var index = 0;
            clippedVertices.length = 0;
            clippedTriangles.length = 0;
            for (var i = 0; i < trianglesLength; i += 3) {
                var vertexOffset = triangles[i] << 1;
                var x1 = vertices[vertexOffset], y1 = vertices[vertexOffset + 1];
                var u1 = uvs[vertexOffset], v1 = uvs[vertexOffset + 1];
                vertexOffset = triangles[i + 1] << 1;
                var x2 = vertices[vertexOffset], y2 = vertices[vertexOffset + 1];
                var u2 = uvs[vertexOffset], v2 = uvs[vertexOffset + 1];
                vertexOffset = triangles[i + 2] << 1;
                var x3 = vertices[vertexOffset], y3 = vertices[vertexOffset + 1];
                var u3 = uvs[vertexOffset], v3 = uvs[vertexOffset + 1];
                for (var p = 0; p < polygonsCount; p++) {
                    var s = clippedVertices.length;
                    if (this.clip(x1, y1, x2, y2, x3, y3, polygons[p], clipOutput)) {
                        var clipOutputLength = clipOutput.length;
                        if (clipOutputLength == 0)
                            continue;
                        var d0 = y2 - y3, d1 = x3 - x2, d2 = x1 - x3, d4 = y3 - y1;
                        var d = 1 / (d0 * d2 + d1 * (y1 - y3));
                        var clipOutputCount = clipOutputLength >> 1;
                        var clipOutputItems = this.clipOutput;
                        var clippedVerticesItems = Utils.setArraySize(clippedVertices, s + clipOutputCount * vertexSize);
                        for (var ii = 0; ii < clipOutputLength; ii += 2, s += vertexSize) {
                            var x = clipOutputItems[ii], y = clipOutputItems[ii + 1];
                            clippedVerticesItems[s] = x;
                            clippedVerticesItems[s + 1] = y;
                            clippedVerticesItems[s + 2] = light.r;
                            clippedVerticesItems[s + 3] = light.g;
                            clippedVerticesItems[s + 4] = light.b;
                            clippedVerticesItems[s + 5] = light.a;
                            var c0 = x - x3, c1 = y - y3;
                            var a = (d0 * c0 + d1 * c1) * d;
                            var b = (d4 * c0 + d2 * c1) * d;
                            var c = 1 - a - b;
                            clippedVerticesItems[s + 6] = u1 * a + u2 * b + u3 * c;
                            clippedVerticesItems[s + 7] = v1 * a + v2 * b + v3 * c;
                            if (twoColor) {
                                clippedVerticesItems[s + 8] = dark.r;
                                clippedVerticesItems[s + 9] = dark.g;
                                clippedVerticesItems[s + 10] = dark.b;
                                clippedVerticesItems[s + 11] = dark.a;
                            }
                        }
                        s = clippedTriangles.length;
                        var clippedTrianglesItems = Utils.setArraySize(clippedTriangles, s + 3 * (clipOutputCount - 2));
                        clipOutputCount--;
                        for (var ii = 1; ii < clipOutputCount; ii++, s += 3) {
                            clippedTrianglesItems[s] = index;
                            clippedTrianglesItems[s + 1] = index + ii;
                            clippedTrianglesItems[s + 2] = index + ii + 1;
                        }
                        index += clipOutputCount + 1;
                    }
                    else {
                        var clippedVerticesItems = Utils.setArraySize(clippedVertices, s + 3 * vertexSize);
                        clippedVerticesItems[s] = x1;
                        clippedVerticesItems[s + 1] = y1;
                        clippedVerticesItems[s + 2] = light.r;
                        clippedVerticesItems[s + 3] = light.g;
                        clippedVerticesItems[s + 4] = light.b;
                        clippedVerticesItems[s + 5] = light.a;
                        if (!twoColor) {
                            clippedVerticesItems[s + 6] = u1;
                            clippedVerticesItems[s + 7] = v1;
                            clippedVerticesItems[s + 8] = x2;
                            clippedVerticesItems[s + 9] = y2;
                            clippedVerticesItems[s + 10] = light.r;
                            clippedVerticesItems[s + 11] = light.g;
                            clippedVerticesItems[s + 12] = light.b;
                            clippedVerticesItems[s + 13] = light.a;
                            clippedVerticesItems[s + 14] = u2;
                            clippedVerticesItems[s + 15] = v2;
                            clippedVerticesItems[s + 16] = x3;
                            clippedVerticesItems[s + 17] = y3;
                            clippedVerticesItems[s + 18] = light.r;
                            clippedVerticesItems[s + 19] = light.g;
                            clippedVerticesItems[s + 20] = light.b;
                            clippedVerticesItems[s + 21] = light.a;
                            clippedVerticesItems[s + 22] = u3;
                            clippedVerticesItems[s + 23] = v3;
                        }
                        else {
                            clippedVerticesItems[s + 6] = u1;
                            clippedVerticesItems[s + 7] = v1;
                            clippedVerticesItems[s + 8] = dark.r;
                            clippedVerticesItems[s + 9] = dark.g;
                            clippedVerticesItems[s + 10] = dark.b;
                            clippedVerticesItems[s + 11] = dark.a;
                            clippedVerticesItems[s + 12] = x2;
                            clippedVerticesItems[s + 13] = y2;
                            clippedVerticesItems[s + 14] = light.r;
                            clippedVerticesItems[s + 15] = light.g;
                            clippedVerticesItems[s + 16] = light.b;
                            clippedVerticesItems[s + 17] = light.a;
                            clippedVerticesItems[s + 18] = u2;
                            clippedVerticesItems[s + 19] = v2;
                            clippedVerticesItems[s + 20] = dark.r;
                            clippedVerticesItems[s + 21] = dark.g;
                            clippedVerticesItems[s + 22] = dark.b;
                            clippedVerticesItems[s + 23] = dark.a;
                            clippedVerticesItems[s + 24] = x3;
                            clippedVerticesItems[s + 25] = y3;
                            clippedVerticesItems[s + 26] = light.r;
                            clippedVerticesItems[s + 27] = light.g;
                            clippedVerticesItems[s + 28] = light.b;
                            clippedVerticesItems[s + 29] = light.a;
                            clippedVerticesItems[s + 30] = u3;
                            clippedVerticesItems[s + 31] = v3;
                            clippedVerticesItems[s + 32] = dark.r;
                            clippedVerticesItems[s + 33] = dark.g;
                            clippedVerticesItems[s + 34] = dark.b;
                            clippedVerticesItems[s + 35] = dark.a;
                        }
                        s = clippedTriangles.length;
                        var clippedTrianglesItems = Utils.setArraySize(clippedTriangles, s + 3);
                        clippedTrianglesItems[s] = index;
                        clippedTrianglesItems[s + 1] = index + 1;
                        clippedTrianglesItems[s + 2] = index + 2;
                        index += 3;
                        break;
                    }
                }
            }
        };
        _SkeletonClipping.prototype.clipTrianglesUnpacked = function (vertices, triangles, trianglesLength, uvs) {
            var clipOutput = this.clipOutput, clippedVertices = this.clippedVertices, clippedUVs = this.clippedUVs;
            var clippedTriangles = this.clippedTriangles;
            var polygons = this.clippingPolygons;
            var polygonsCount = polygons.length;
            var index = 0;
            clippedVertices.length = 0;
            clippedUVs.length = 0;
            clippedTriangles.length = 0;
            for (var i = 0; i < trianglesLength; i += 3) {
                var vertexOffset = triangles[i] << 1;
                var x1 = vertices[vertexOffset], y1 = vertices[vertexOffset + 1];
                var u1 = uvs[vertexOffset], v1 = uvs[vertexOffset + 1];
                vertexOffset = triangles[i + 1] << 1;
                var x2 = vertices[vertexOffset], y2 = vertices[vertexOffset + 1];
                var u2 = uvs[vertexOffset], v2 = uvs[vertexOffset + 1];
                vertexOffset = triangles[i + 2] << 1;
                var x3 = vertices[vertexOffset], y3 = vertices[vertexOffset + 1];
                var u3 = uvs[vertexOffset], v3 = uvs[vertexOffset + 1];
                for (var p = 0; p < polygonsCount; p++) {
                    var s = clippedVertices.length;
                    if (this.clip(x1, y1, x2, y2, x3, y3, polygons[p], clipOutput)) {
                        var clipOutputLength = clipOutput.length;
                        if (clipOutputLength == 0)
                            continue;
                        var d0 = y2 - y3, d1 = x3 - x2, d2 = x1 - x3, d4 = y3 - y1;
                        var d = 1 / (d0 * d2 + d1 * (y1 - y3));
                        var clipOutputCount = clipOutputLength >> 1;
                        var clipOutputItems = this.clipOutput;
                        var clippedVerticesItems = Utils.setArraySize(clippedVertices, s + clipOutputCount * 2);
                        var clippedUVsItems = Utils.setArraySize(clippedUVs, s + clipOutputCount * 2);
                        for (var ii = 0; ii < clipOutputLength; ii += 2, s += 2) {
                            var x = clipOutputItems[ii], y = clipOutputItems[ii + 1];
                            clippedVerticesItems[s] = x;
                            clippedVerticesItems[s + 1] = y;
                            var c0 = x - x3, c1 = y - y3;
                            var a = (d0 * c0 + d1 * c1) * d;
                            var b = (d4 * c0 + d2 * c1) * d;
                            var c = 1 - a - b;
                            clippedUVsItems[s] = u1 * a + u2 * b + u3 * c;
                            clippedUVsItems[s + 1] = v1 * a + v2 * b + v3 * c;
                        }
                        s = clippedTriangles.length;
                        var clippedTrianglesItems = Utils.setArraySize(clippedTriangles, s + 3 * (clipOutputCount - 2));
                        clipOutputCount--;
                        for (var ii = 1; ii < clipOutputCount; ii++, s += 3) {
                            clippedTrianglesItems[s] = index;
                            clippedTrianglesItems[s + 1] = index + ii;
                            clippedTrianglesItems[s + 2] = index + ii + 1;
                        }
                        index += clipOutputCount + 1;
                    }
                    else {
                        var clippedVerticesItems = Utils.setArraySize(clippedVertices, s + 3 * 2);
                        clippedVerticesItems[s] = x1;
                        clippedVerticesItems[s + 1] = y1;
                        clippedVerticesItems[s + 2] = x2;
                        clippedVerticesItems[s + 3] = y2;
                        clippedVerticesItems[s + 4] = x3;
                        clippedVerticesItems[s + 5] = y3;
                        var clippedUVSItems = Utils.setArraySize(clippedUVs, s + 3 * 2);
                        clippedUVSItems[s] = u1;
                        clippedUVSItems[s + 1] = v1;
                        clippedUVSItems[s + 2] = u2;
                        clippedUVSItems[s + 3] = v2;
                        clippedUVSItems[s + 4] = u3;
                        clippedUVSItems[s + 5] = v3;
                        s = clippedTriangles.length;
                        var clippedTrianglesItems = Utils.setArraySize(clippedTriangles, s + 3);
                        clippedTrianglesItems[s] = index;
                        clippedTrianglesItems[s + 1] = index + 1;
                        clippedTrianglesItems[s + 2] = index + 2;
                        index += 3;
                        break;
                    }
                }
            }
        };
        _SkeletonClipping.prototype.clip = function (x1, y1, x2, y2, x3, y3, clippingArea, output) {
            var originalOutput = output;
            var clipped = false;
            var input;
            if (clippingArea.length % 4 >= 2) {
                input = output;
                output = this.scratch;
            }
            else
                input = this.scratch;
            input.length = 0;
            input.push(x1);
            input.push(y1);
            input.push(x2);
            input.push(y2);
            input.push(x3);
            input.push(y3);
            input.push(x1);
            input.push(y1);
            output.length = 0;
            var clippingVerticesLast = clippingArea.length - 4;
            var clippingVertices = clippingArea;
            for (var i = 0;; i += 2) {
                var edgeX = clippingVertices[i], edgeY = clippingVertices[i + 1];
                var ex = edgeX - clippingVertices[i + 2], ey = edgeY - clippingVertices[i + 3];
                var outputStart = output.length;
                var inputVertices = input;
                for (var ii = 0, nn = input.length - 2; ii < nn;) {
                    var inputX = inputVertices[ii], inputY = inputVertices[ii + 1];
                    ii += 2;
                    var inputX2 = inputVertices[ii], inputY2 = inputVertices[ii + 1];
                    var s2 = ey * (edgeX - inputX2) > ex * (edgeY - inputY2);
                    var s1 = ey * (edgeX - inputX) - ex * (edgeY - inputY);
                    if (s1 > 0) {
                        if (s2) {
                            output.push(inputX2);
                            output.push(inputY2);
                            continue;
                        }
                        var ix = inputX2 - inputX, iy = inputY2 - inputY, t = s1 / (ix * ey - iy * ex);
                        if (t >= 0 && t <= 1) {
                            output.push(inputX + ix * t);
                            output.push(inputY + iy * t);
                        }
                        else {
                            output.push(inputX2);
                            output.push(inputY2);
                            continue;
                        }
                    }
                    else if (s2) {
                        var ix = inputX2 - inputX, iy = inputY2 - inputY, t = s1 / (ix * ey - iy * ex);
                        if (t >= 0 && t <= 1) {
                            output.push(inputX + ix * t);
                            output.push(inputY + iy * t);
                            output.push(inputX2);
                            output.push(inputY2);
                        }
                        else {
                            output.push(inputX2);
                            output.push(inputY2);
                            continue;
                        }
                    }
                    clipped = true;
                }
                if (outputStart == output.length) {
                    originalOutput.length = 0;
                    return true;
                }
                output.push(output[0]);
                output.push(output[1]);
                if (i == clippingVerticesLast)
                    break;
                var temp = output;
                output = input;
                output.length = 0;
                input = temp;
            }
            if (originalOutput != output) {
                originalOutput.length = 0;
                for (var i = 0, n = output.length - 2; i < n; i++)
                    originalOutput[i] = output[i];
            }
            else
                originalOutput.length = originalOutput.length - 2;
            return clipped;
        };
        _SkeletonClipping.makeClockwise = function (polygon) {
            var vertices = polygon;
            var verticeslength = polygon.length;
            var area = vertices[verticeslength - 2] * vertices[1] - vertices[0] * vertices[verticeslength - 1], p1x = 0, p1y = 0, p2x = 0, p2y = 0;
            for (var i = 0, n = verticeslength - 3; i < n; i += 2) {
                p1x = vertices[i];
                p1y = vertices[i + 1];
                p2x = vertices[i + 2];
                p2y = vertices[i + 3];
                area += p1x * p2y - p2x * p1y;
            }
            if (area < 0)
                return;
            for (var i = 0, lastX = verticeslength - 2, n = verticeslength >> 1; i < n; i += 2) {
                var x = vertices[i], y = vertices[i + 1];
                var other = lastX - i;
                vertices[i] = vertices[other];
                vertices[i + 1] = vertices[other + 1];
                vertices[other] = x;
                vertices[other + 1] = y;
            }
        };
        return _SkeletonClipping;
    }());
    var SkeletonJson = (function () {
        function class_65(attachmentLoader) {
            this.scale = 1;
            this.linkedMeshes = new Array();
            this.attachmentLoader = attachmentLoader;
        }
        class_65.prototype.readSkeletonData = function (json) {
            var _q, _r;
            var scale = this.scale;
            var skeletonData = new SkeletonData();
            var root = typeof json === "string" ? JSON.parse(json) : json;
            var skeletonMap = root.skeleton;
            if (skeletonMap) {
                skeletonData.hash = skeletonMap.hash;
                skeletonData.version = skeletonMap.spine;
                skeletonData.x = skeletonMap.x;
                skeletonData.y = skeletonMap.y;
                skeletonData.width = skeletonMap.width;
                skeletonData.height = skeletonMap.height;
                skeletonData.referenceScale = getValue(skeletonMap, "referenceScale", 100) * scale;
                skeletonData.fps = skeletonMap.fps;
                skeletonData.imagesPath = (_q = skeletonMap.images) !== null && _q !== void 0 ? _q : null;
                skeletonData.audioPath = (_r = skeletonMap.audio) !== null && _r !== void 0 ? _r : null;
            }
            if (root.bones) {
                for (var i = 0; i < root.bones.length; i++) {
                    var boneMap = root.bones[i];
                    var parent_5 = null;
                    var parentName = getValue(boneMap, "parent", null);
                    if (parentName)
                        parent_5 = skeletonData.findBone(parentName);
                    var data = new BoneData(skeletonData.bones.length, boneMap.name, parent_5);
                    data.length = getValue(boneMap, "length", 0) * scale;
                    data.x = getValue(boneMap, "x", 0) * scale;
                    data.y = getValue(boneMap, "y", 0) * scale;
                    data.rotation = getValue(boneMap, "rotation", 0);
                    data.scaleX = getValue(boneMap, "scaleX", 1);
                    data.scaleY = getValue(boneMap, "scaleY", 1);
                    data.shearX = getValue(boneMap, "shearX", 0);
                    data.shearY = getValue(boneMap, "shearY", 0);
                    data.inherit = Utils.enumValue(Inherit, getValue(boneMap, "inherit", "Normal"));
                    data.skinRequired = getValue(boneMap, "skin", false);
                    var color = getValue(boneMap, "color", null);
                    if (color)
                        data.color.setFromString(color);
                    skeletonData.bones.push(data);
                }
            }
            if (root.slots) {
                for (var i = 0; i < root.slots.length; i++) {
                    var slotMap = root.slots[i];
                    var slotName = slotMap.name;
                    var boneData = skeletonData.findBone(slotMap.bone);
                    if (!boneData)
                        throw new Error("Couldn't find bone ".concat(slotMap.bone, " for slot ").concat(slotName));
                    var data = new SlotData(skeletonData.slots.length, slotName, boneData);
                    var color = getValue(slotMap, "color", null);
                    if (color)
                        data.color.setFromString(color);
                    var dark = getValue(slotMap, "dark", null);
                    if (dark)
                        data.darkColor = Color.fromString(dark);
                    data.attachmentName = getValue(slotMap, "attachment", null);
                    data.blendMode = Utils.enumValue(BlendMode, getValue(slotMap, "blend", "normal"));
                    data.visible = getValue(slotMap, "visible", true);
                    skeletonData.slots.push(data);
                }
            }
            if (root.ik) {
                for (var i = 0; i < root.ik.length; i++) {
                    var constraintMap = root.ik[i];
                    var data = new IkConstraintData(constraintMap.name);
                    data.order = getValue(constraintMap, "order", 0);
                    data.skinRequired = getValue(constraintMap, "skin", false);
                    for (var ii = 0; ii < constraintMap.bones.length; ii++) {
                        var bone = skeletonData.findBone(constraintMap.bones[ii]);
                        if (!bone)
                            throw new Error("Couldn't find bone ".concat(constraintMap.bones[ii], " for IK constraint ").concat(constraintMap.name, "."));
                        data.bones.push(bone);
                    }
                    var target = skeletonData.findBone(constraintMap.target);
                    ;
                    if (!target)
                        throw new Error("Couldn't find target bone ".concat(constraintMap.target, " for IK constraint ").concat(constraintMap.name, "."));
                    data.target = target;
                    data.mix = getValue(constraintMap, "mix", 1);
                    data.softness = getValue(constraintMap, "softness", 0) * scale;
                    data.bendDirection = getValue(constraintMap, "bendPositive", true) ? 1 : -1;
                    data.compress = getValue(constraintMap, "compress", false);
                    data.stretch = getValue(constraintMap, "stretch", false);
                    data.uniform = getValue(constraintMap, "uniform", false);
                    skeletonData.ikConstraints.push(data);
                }
            }
            if (root.transform) {
                for (var i = 0; i < root.transform.length; i++) {
                    var constraintMap = root.transform[i];
                    var data = new TransformConstraintData(constraintMap.name);
                    data.order = getValue(constraintMap, "order", 0);
                    data.skinRequired = getValue(constraintMap, "skin", false);
                    for (var ii = 0; ii < constraintMap.bones.length; ii++) {
                        var boneName = constraintMap.bones[ii];
                        var bone = skeletonData.findBone(boneName);
                        if (!bone)
                            throw new Error("Couldn't find bone ".concat(boneName, " for transform constraint ").concat(constraintMap.name, "."));
                        data.bones.push(bone);
                    }
                    var targetName = constraintMap.target;
                    var target = skeletonData.findBone(targetName);
                    if (!target)
                        throw new Error("Couldn't find target bone ".concat(targetName, " for transform constraint ").concat(constraintMap.name, "."));
                    data.target = target;
                    data.local = getValue(constraintMap, "local", false);
                    data.relative = getValue(constraintMap, "relative", false);
                    data.offsetRotation = getValue(constraintMap, "rotation", 0);
                    data.offsetX = getValue(constraintMap, "x", 0) * scale;
                    data.offsetY = getValue(constraintMap, "y", 0) * scale;
                    data.offsetScaleX = getValue(constraintMap, "scaleX", 0);
                    data.offsetScaleY = getValue(constraintMap, "scaleY", 0);
                    data.offsetShearY = getValue(constraintMap, "shearY", 0);
                    data.mixRotate = getValue(constraintMap, "mixRotate", 1);
                    data.mixX = getValue(constraintMap, "mixX", 1);
                    data.mixY = getValue(constraintMap, "mixY", data.mixX);
                    data.mixScaleX = getValue(constraintMap, "mixScaleX", 1);
                    data.mixScaleY = getValue(constraintMap, "mixScaleY", data.mixScaleX);
                    data.mixShearY = getValue(constraintMap, "mixShearY", 1);
                    skeletonData.transformConstraints.push(data);
                }
            }
            if (root.path) {
                for (var i = 0; i < root.path.length; i++) {
                    var constraintMap = root.path[i];
                    var data = new PathConstraintData(constraintMap.name);
                    data.order = getValue(constraintMap, "order", 0);
                    data.skinRequired = getValue(constraintMap, "skin", false);
                    for (var ii = 0; ii < constraintMap.bones.length; ii++) {
                        var boneName = constraintMap.bones[ii];
                        var bone = skeletonData.findBone(boneName);
                        if (!bone)
                            throw new Error("Couldn't find bone ".concat(boneName, " for path constraint ").concat(constraintMap.name, "."));
                        data.bones.push(bone);
                    }
                    var targetName = constraintMap.target;
                    var target = skeletonData.findSlot(targetName);
                    if (!target)
                        throw new Error("Couldn't find target slot ".concat(targetName, " for path constraint ").concat(constraintMap.name, "."));
                    data.target = target;
                    data.positionMode = Utils.enumValue(PositionMode, getValue(constraintMap, "positionMode", "Percent"));
                    data.spacingMode = Utils.enumValue(SpacingMode, getValue(constraintMap, "spacingMode", "Length"));
                    data.rotateMode = Utils.enumValue(RotateMode, getValue(constraintMap, "rotateMode", "Tangent"));
                    data.offsetRotation = getValue(constraintMap, "rotation", 0);
                    data.position = getValue(constraintMap, "position", 0);
                    if (data.positionMode == 0)
                        data.position *= scale;
                    data.spacing = getValue(constraintMap, "spacing", 0);
                    if (data.spacingMode == 0 || data.spacingMode == 1)
                        data.spacing *= scale;
                    data.mixRotate = getValue(constraintMap, "mixRotate", 1);
                    data.mixX = getValue(constraintMap, "mixX", 1);
                    data.mixY = getValue(constraintMap, "mixY", data.mixX);
                    skeletonData.pathConstraints.push(data);
                }
            }
            if (root.physics) {
                for (var i = 0; i < root.physics.length; i++) {
                    var constraintMap = root.physics[i];
                    var data = new PhysicsConstraintData(constraintMap.name);
                    data.order = getValue(constraintMap, "order", 0);
                    data.skinRequired = getValue(constraintMap, "skin", false);
                    var boneName = constraintMap.bone;
                    var bone = skeletonData.findBone(boneName);
                    if (bone == null)
                        throw new Error("Physics bone not found: " + boneName);
                    data.bone = bone;
                    data.x = getValue(constraintMap, "x", 0);
                    data.y = getValue(constraintMap, "y", 0);
                    data.rotate = getValue(constraintMap, "rotate", 0);
                    data.scaleX = getValue(constraintMap, "scaleX", 0);
                    data.shearX = getValue(constraintMap, "shearX", 0);
                    data.limit = getValue(constraintMap, "limit", 5e3) * scale;
                    data.step = 1 / getValue(constraintMap, "fps", 60);
                    data.inertia = getValue(constraintMap, "inertia", 1);
                    data.strength = getValue(constraintMap, "strength", 100);
                    data.damping = getValue(constraintMap, "damping", 1);
                    data.massInverse = 1 / getValue(constraintMap, "mass", 1);
                    data.wind = getValue(constraintMap, "wind", 0);
                    data.gravity = getValue(constraintMap, "gravity", 0);
                    data.mix = getValue(constraintMap, "mix", 1);
                    data.inertiaGlobal = getValue(constraintMap, "inertiaGlobal", false);
                    data.strengthGlobal = getValue(constraintMap, "strengthGlobal", false);
                    data.dampingGlobal = getValue(constraintMap, "dampingGlobal", false);
                    data.massGlobal = getValue(constraintMap, "massGlobal", false);
                    data.windGlobal = getValue(constraintMap, "windGlobal", false);
                    data.gravityGlobal = getValue(constraintMap, "gravityGlobal", false);
                    data.mixGlobal = getValue(constraintMap, "mixGlobal", false);
                    skeletonData.physicsConstraints.push(data);
                }
            }
            if (root.skins) {
                for (var i = 0; i < root.skins.length; i++) {
                    var skinMap = root.skins[i];
                    var skin = new Skin(skinMap.name);
                    if (skinMap.bones) {
                        for (var ii = 0; ii < skinMap.bones.length; ii++) {
                            var boneName = skinMap.bones[ii];
                            var bone = skeletonData.findBone(boneName);
                            if (!bone)
                                throw new Error("Couldn't find bone ".concat(boneName, " for skin ").concat(skinMap.name, "."));
                            skin.bones.push(bone);
                        }
                    }
                    if (skinMap.ik) {
                        for (var ii = 0; ii < skinMap.ik.length; ii++) {
                            var constraintName = skinMap.ik[ii];
                            var constraint = skeletonData.findIkConstraint(constraintName);
                            if (!constraint)
                                throw new Error("Couldn't find IK constraint ".concat(constraintName, " for skin ").concat(skinMap.name, "."));
                            skin.constraints.push(constraint);
                        }
                    }
                    if (skinMap.transform) {
                        for (var ii = 0; ii < skinMap.transform.length; ii++) {
                            var constraintName = skinMap.transform[ii];
                            var constraint = skeletonData.findTransformConstraint(constraintName);
                            if (!constraint)
                                throw new Error("Couldn't find transform constraint ".concat(constraintName, " for skin ").concat(skinMap.name, "."));
                            skin.constraints.push(constraint);
                        }
                    }
                    if (skinMap.path) {
                        for (var ii = 0; ii < skinMap.path.length; ii++) {
                            var constraintName = skinMap.path[ii];
                            var constraint = skeletonData.findPathConstraint(constraintName);
                            if (!constraint)
                                throw new Error("Couldn't find path constraint ".concat(constraintName, " for skin ").concat(skinMap.name, "."));
                            skin.constraints.push(constraint);
                        }
                    }
                    if (skinMap.physics) {
                        for (var ii = 0; ii < skinMap.physics.length; ii++) {
                            var constraintName = skinMap.physics[ii];
                            var constraint = skeletonData.findPhysicsConstraint(constraintName);
                            if (!constraint)
                                throw new Error("Couldn't find physics constraint ".concat(constraintName, " for skin ").concat(skinMap.name, "."));
                            skin.constraints.push(constraint);
                        }
                    }
                    for (var slotName in skinMap.attachments) {
                        var slot = skeletonData.findSlot(slotName);
                        if (!slot)
                            throw new Error("Couldn't find slot ".concat(slotName, " for skin ").concat(skinMap.name, "."));
                        var slotMap = skinMap.attachments[slotName];
                        for (var entryName in slotMap) {
                            var attachment = this.readAttachment(slotMap[entryName], skin, slot.index, entryName, skeletonData);
                            if (attachment)
                                skin.setAttachment(slot.index, entryName, attachment);
                        }
                    }
                    skeletonData.skins.push(skin);
                    if (skin.name == "default")
                        skeletonData.defaultSkin = skin;
                }
            }
            for (var i = 0, n = this.linkedMeshes.length; i < n; i++) {
                var linkedMesh = this.linkedMeshes[i];
                var skin = !linkedMesh.skin ? skeletonData.defaultSkin : skeletonData.findSkin(linkedMesh.skin);
                if (!skin)
                    throw new Error("Skin not found: ".concat(linkedMesh.skin));
                var parent_6 = skin.getAttachment(linkedMesh.slotIndex, linkedMesh.parent);
                if (!parent_6)
                    throw new Error("Parent mesh not found: ".concat(linkedMesh.parent));
                linkedMesh.mesh.timelineAttachment = linkedMesh.inheritTimeline ? parent_6 : linkedMesh.mesh;
                linkedMesh.mesh.setParentMesh(parent_6);
                if (linkedMesh.mesh.region != null)
                    linkedMesh.mesh.updateRegion();
            }
            this.linkedMeshes.length = 0;
            if (root.events) {
                for (var eventName in root.events) {
                    var eventMap = root.events[eventName];
                    var data = new EventData(eventName);
                    data.intValue = getValue(eventMap, "int", 0);
                    data.floatValue = getValue(eventMap, "float", 0);
                    data.stringValue = getValue(eventMap, "string", "");
                    data.audioPath = getValue(eventMap, "audio", null);
                    if (data.audioPath) {
                        data.volume = getValue(eventMap, "volume", 1);
                        data.balance = getValue(eventMap, "balance", 0);
                    }
                    skeletonData.events.push(data);
                }
            }
            if (root.animations) {
                for (var animationName in root.animations) {
                    var animationMap = root.animations[animationName];
                    this.readAnimation(animationMap, animationName, skeletonData);
                }
            }
            return skeletonData;
        };
        class_65.prototype.readAttachment = function (map, skin, slotIndex, name, skeletonData) {
            var scale = this.scale;
            name = getValue(map, "name", name);
            switch (getValue(map, "type", "region")) {
                case "region": {
                    var path = getValue(map, "path", name);
                    var sequence = this.readSequence(getValue(map, "sequence", null));
                    var region = this.attachmentLoader.newRegionAttachment(skin, name, path, sequence);
                    if (!region)
                        return null;
                    region.path = path;
                    region.x = getValue(map, "x", 0) * scale;
                    region.y = getValue(map, "y", 0) * scale;
                    region.scaleX = getValue(map, "scaleX", 1);
                    region.scaleY = getValue(map, "scaleY", 1);
                    region.rotation = getValue(map, "rotation", 0);
                    region.width = map.width * scale;
                    region.height = map.height * scale;
                    region.sequence = sequence;
                    var color = getValue(map, "color", null);
                    if (color)
                        region.color.setFromString(color);
                    if (region.region != null)
                        region.updateRegion();
                    return region;
                }
                case "boundingbox": {
                    var box = this.attachmentLoader.newBoundingBoxAttachment(skin, name);
                    if (!box)
                        return null;
                    this.readVertices(map, box, map.vertexCount << 1);
                    var color = getValue(map, "color", null);
                    if (color)
                        box.color.setFromString(color);
                    return box;
                }
                case "mesh":
                case "linkedmesh": {
                    var path = getValue(map, "path", name);
                    var sequence = this.readSequence(getValue(map, "sequence", null));
                    var mesh = this.attachmentLoader.newMeshAttachment(skin, name, path, sequence);
                    if (!mesh)
                        return null;
                    mesh.path = path;
                    var color = getValue(map, "color", null);
                    if (color)
                        mesh.color.setFromString(color);
                    mesh.width = getValue(map, "width", 0) * scale;
                    mesh.height = getValue(map, "height", 0) * scale;
                    mesh.sequence = sequence;
                    var parent_7 = getValue(map, "parent", null);
                    if (parent_7) {
                        this.linkedMeshes.push(new LinkedMesh2(mesh, getValue(map, "skin", null), slotIndex, parent_7, getValue(map, "timelines", true)));
                        return mesh;
                    }
                    var uvs = map.uvs;
                    this.readVertices(map, mesh, uvs.length);
                    mesh.triangles = map.triangles;
                    mesh.regionUVs = uvs;
                    if (mesh.region != null)
                        mesh.updateRegion();
                    mesh.edges = getValue(map, "edges", null);
                    mesh.hullLength = getValue(map, "hull", 0) * 2;
                    return mesh;
                }
                case "path": {
                    var path = this.attachmentLoader.newPathAttachment(skin, name);
                    if (!path)
                        return null;
                    path.closed = getValue(map, "closed", false);
                    path.constantSpeed = getValue(map, "constantSpeed", true);
                    var vertexCount = map.vertexCount;
                    this.readVertices(map, path, vertexCount << 1);
                    var lengths = Utils.newArray(vertexCount / 3, 0);
                    for (var i = 0; i < map.lengths.length; i++)
                        lengths[i] = map.lengths[i] * scale;
                    path.lengths = lengths;
                    var color = getValue(map, "color", null);
                    if (color)
                        path.color.setFromString(color);
                    return path;
                }
                case "point": {
                    var point = this.attachmentLoader.newPointAttachment(skin, name);
                    if (!point)
                        return null;
                    point.x = getValue(map, "x", 0) * scale;
                    point.y = getValue(map, "y", 0) * scale;
                    point.rotation = getValue(map, "rotation", 0);
                    var color = getValue(map, "color", null);
                    if (color)
                        point.color.setFromString(color);
                    return point;
                }
                case "clipping": {
                    var clip = this.attachmentLoader.newClippingAttachment(skin, name);
                    if (!clip)
                        return null;
                    var end = getValue(map, "end", null);
                    if (end)
                        clip.endSlot = skeletonData.findSlot(end);
                    var vertexCount = map.vertexCount;
                    this.readVertices(map, clip, vertexCount << 1);
                    var color = getValue(map, "color", null);
                    if (color)
                        clip.color.setFromString(color);
                    return clip;
                }
            }
            return null;
        };
        class_65.prototype.readSequence = function (map) {
            if (map == null)
                return null;
            var sequence = new Sequence(getValue(map, "count", 0));
            sequence.start = getValue(map, "start", 1);
            sequence.digits = getValue(map, "digits", 0);
            sequence.setupIndex = getValue(map, "setup", 0);
            return sequence;
        };
        class_65.prototype.readVertices = function (map, attachment, verticesLength) {
            var scale = this.scale;
            attachment.worldVerticesLength = verticesLength;
            var vertices = map.vertices;
            if (verticesLength == vertices.length) {
                var scaledVertices = Utils.toFloatArray(vertices);
                if (scale != 1) {
                    for (var i = 0, n = vertices.length; i < n; i++)
                        scaledVertices[i] *= scale;
                }
                attachment.vertices = scaledVertices;
                return;
            }
            var weights = new Array();
            var bones = new Array();
            for (var i = 0, n = vertices.length; i < n;) {
                var boneCount = vertices[i++];
                bones.push(boneCount);
                for (var nn = i + boneCount * 4; i < nn; i += 4) {
                    bones.push(vertices[i]);
                    weights.push(vertices[i + 1] * scale);
                    weights.push(vertices[i + 2] * scale);
                    weights.push(vertices[i + 3]);
                }
            }
            attachment.bones = bones;
            attachment.vertices = Utils.toFloatArray(weights);
        };
        class_65.prototype.readAnimation = function (map, name, skeletonData) {
            var scale = this.scale;
            var timelines = new Array();
            if (map.slots) {
                for (var slotName in map.slots) {
                    var slotMap = map.slots[slotName];
                    var slot = skeletonData.findSlot(slotName);
                    if (!slot)
                        throw new Error("Slot not found: " + slotName);
                    var slotIndex = slot.index;
                    for (var timelineName in slotMap) {
                        var timelineMap = slotMap[timelineName];
                        if (!timelineMap)
                            continue;
                        var frames_1 = timelineMap.length;
                        if (timelineName == "attachment") {
                            var timeline = new AttachmentTimeline(frames_1, slotIndex);
                            for (var frame = 0; frame < frames_1; frame++) {
                                var keyMap = timelineMap[frame];
                                timeline.setFrame(frame, getValue(keyMap, "time", 0), getValue(keyMap, "name", null));
                            }
                            timelines.push(timeline);
                        }
                        else if (timelineName == "rgba") {
                            var timeline = new RGBATimeline(frames_1, frames_1 << 2, slotIndex);
                            var keyMap = timelineMap[0];
                            var time = getValue(keyMap, "time", 0);
                            var color = Color.fromString(keyMap.color);
                            for (var frame = 0, bezier = 0;; frame++) {
                                timeline.setFrame(frame, time, color.r, color.g, color.b, color.a);
                                var nextMap = timelineMap[frame + 1];
                                if (!nextMap) {
                                    timeline.shrink(bezier);
                                    break;
                                }
                                var time2 = getValue(nextMap, "time", 0);
                                var newColor = Color.fromString(nextMap.color);
                                var curve = keyMap.curve;
                                if (curve) {
                                    bezier = readCurve(curve, timeline, bezier, frame, 0, time, time2, color.r, newColor.r, 1);
                                    bezier = readCurve(curve, timeline, bezier, frame, 1, time, time2, color.g, newColor.g, 1);
                                    bezier = readCurve(curve, timeline, bezier, frame, 2, time, time2, color.b, newColor.b, 1);
                                    bezier = readCurve(curve, timeline, bezier, frame, 3, time, time2, color.a, newColor.a, 1);
                                }
                                time = time2;
                                color = newColor;
                                keyMap = nextMap;
                            }
                            timelines.push(timeline);
                        }
                        else if (timelineName == "rgb") {
                            var timeline = new RGBTimeline(frames_1, frames_1 * 3, slotIndex);
                            var keyMap = timelineMap[0];
                            var time = getValue(keyMap, "time", 0);
                            var color = Color.fromString(keyMap.color);
                            for (var frame = 0, bezier = 0;; frame++) {
                                timeline.setFrame(frame, time, color.r, color.g, color.b);
                                var nextMap = timelineMap[frame + 1];
                                if (!nextMap) {
                                    timeline.shrink(bezier);
                                    break;
                                }
                                var time2 = getValue(nextMap, "time", 0);
                                var newColor = Color.fromString(nextMap.color);
                                var curve = keyMap.curve;
                                if (curve) {
                                    bezier = readCurve(curve, timeline, bezier, frame, 0, time, time2, color.r, newColor.r, 1);
                                    bezier = readCurve(curve, timeline, bezier, frame, 1, time, time2, color.g, newColor.g, 1);
                                    bezier = readCurve(curve, timeline, bezier, frame, 2, time, time2, color.b, newColor.b, 1);
                                }
                                time = time2;
                                color = newColor;
                                keyMap = nextMap;
                            }
                            timelines.push(timeline);
                        }
                        else if (timelineName == "alpha") {
                            timelines.push(readTimeline12(timelineMap, new AlphaTimeline(frames_1, frames_1, slotIndex), 0, 1));
                        }
                        else if (timelineName == "rgba2") {
                            var timeline = new RGBA2Timeline(frames_1, frames_1 * 7, slotIndex);
                            var keyMap = timelineMap[0];
                            var time = getValue(keyMap, "time", 0);
                            var color = Color.fromString(keyMap.light);
                            var color2 = Color.fromString(keyMap.dark);
                            for (var frame = 0, bezier = 0;; frame++) {
                                timeline.setFrame(frame, time, color.r, color.g, color.b, color.a, color2.r, color2.g, color2.b);
                                var nextMap = timelineMap[frame + 1];
                                if (!nextMap) {
                                    timeline.shrink(bezier);
                                    break;
                                }
                                var time2 = getValue(nextMap, "time", 0);
                                var newColor = Color.fromString(nextMap.light);
                                var newColor2 = Color.fromString(nextMap.dark);
                                var curve = keyMap.curve;
                                if (curve) {
                                    bezier = readCurve(curve, timeline, bezier, frame, 0, time, time2, color.r, newColor.r, 1);
                                    bezier = readCurve(curve, timeline, bezier, frame, 1, time, time2, color.g, newColor.g, 1);
                                    bezier = readCurve(curve, timeline, bezier, frame, 2, time, time2, color.b, newColor.b, 1);
                                    bezier = readCurve(curve, timeline, bezier, frame, 3, time, time2, color.a, newColor.a, 1);
                                    bezier = readCurve(curve, timeline, bezier, frame, 4, time, time2, color2.r, newColor2.r, 1);
                                    bezier = readCurve(curve, timeline, bezier, frame, 5, time, time2, color2.g, newColor2.g, 1);
                                    bezier = readCurve(curve, timeline, bezier, frame, 6, time, time2, color2.b, newColor2.b, 1);
                                }
                                time = time2;
                                color = newColor;
                                color2 = newColor2;
                                keyMap = nextMap;
                            }
                            timelines.push(timeline);
                        }
                        else if (timelineName == "rgb2") {
                            var timeline = new RGB2Timeline(frames_1, frames_1 * 6, slotIndex);
                            var keyMap = timelineMap[0];
                            var time = getValue(keyMap, "time", 0);
                            var color = Color.fromString(keyMap.light);
                            var color2 = Color.fromString(keyMap.dark);
                            for (var frame = 0, bezier = 0;; frame++) {
                                timeline.setFrame(frame, time, color.r, color.g, color.b, color2.r, color2.g, color2.b);
                                var nextMap = timelineMap[frame + 1];
                                if (!nextMap) {
                                    timeline.shrink(bezier);
                                    break;
                                }
                                var time2 = getValue(nextMap, "time", 0);
                                var newColor = Color.fromString(nextMap.light);
                                var newColor2 = Color.fromString(nextMap.dark);
                                var curve = keyMap.curve;
                                if (curve) {
                                    bezier = readCurve(curve, timeline, bezier, frame, 0, time, time2, color.r, newColor.r, 1);
                                    bezier = readCurve(curve, timeline, bezier, frame, 1, time, time2, color.g, newColor.g, 1);
                                    bezier = readCurve(curve, timeline, bezier, frame, 2, time, time2, color.b, newColor.b, 1);
                                    bezier = readCurve(curve, timeline, bezier, frame, 3, time, time2, color2.r, newColor2.r, 1);
                                    bezier = readCurve(curve, timeline, bezier, frame, 4, time, time2, color2.g, newColor2.g, 1);
                                    bezier = readCurve(curve, timeline, bezier, frame, 5, time, time2, color2.b, newColor2.b, 1);
                                }
                                time = time2;
                                color = newColor;
                                color2 = newColor2;
                                keyMap = nextMap;
                            }
                            timelines.push(timeline);
                        }
                    }
                }
            }
            if (map.bones) {
                for (var boneName in map.bones) {
                    var boneMap = map.bones[boneName];
                    var bone = skeletonData.findBone(boneName);
                    if (!bone)
                        throw new Error("Bone not found: " + boneName);
                    var boneIndex = bone.index;
                    for (var timelineName in boneMap) {
                        var timelineMap = boneMap[timelineName];
                        var frames_2 = timelineMap.length;
                        if (frames_2 == 0)
                            continue;
                        if (timelineName === "rotate") {
                            timelines.push(readTimeline12(timelineMap, new RotateTimeline(frames_2, frames_2, boneIndex), 0, 1));
                        }
                        else if (timelineName === "translate") {
                            var timeline = new TranslateTimeline(frames_2, frames_2 << 1, boneIndex);
                            timelines.push(readTimeline22(timelineMap, timeline, "x", "y", 0, scale));
                        }
                        else if (timelineName === "translatex") {
                            var timeline = new TranslateXTimeline(frames_2, frames_2, boneIndex);
                            timelines.push(readTimeline12(timelineMap, timeline, 0, scale));
                        }
                        else if (timelineName === "translatey") {
                            var timeline = new TranslateYTimeline(frames_2, frames_2, boneIndex);
                            timelines.push(readTimeline12(timelineMap, timeline, 0, scale));
                        }
                        else if (timelineName === "scale") {
                            var timeline = new ScaleTimeline(frames_2, frames_2 << 1, boneIndex);
                            timelines.push(readTimeline22(timelineMap, timeline, "x", "y", 1, 1));
                        }
                        else if (timelineName === "scalex") {
                            var timeline = new ScaleXTimeline(frames_2, frames_2, boneIndex);
                            timelines.push(readTimeline12(timelineMap, timeline, 1, 1));
                        }
                        else if (timelineName === "scaley") {
                            var timeline = new ScaleYTimeline(frames_2, frames_2, boneIndex);
                            timelines.push(readTimeline12(timelineMap, timeline, 1, 1));
                        }
                        else if (timelineName === "shear") {
                            var timeline = new ShearTimeline(frames_2, frames_2 << 1, boneIndex);
                            timelines.push(readTimeline22(timelineMap, timeline, "x", "y", 0, 1));
                        }
                        else if (timelineName === "shearx") {
                            var timeline = new ShearXTimeline(frames_2, frames_2, boneIndex);
                            timelines.push(readTimeline12(timelineMap, timeline, 0, 1));
                        }
                        else if (timelineName === "sheary") {
                            var timeline = new ShearYTimeline(frames_2, frames_2, boneIndex);
                            timelines.push(readTimeline12(timelineMap, timeline, 0, 1));
                        }
                        else if (timelineName === "inherit") {
                            var timeline = new InheritTimeline(frames_2, bone.index);
                            for (var frame = 0; frame < timelineMap.length; frame++) {
                                var aFrame = timelineMap[frame];
                                timeline.setFrame(frame, getValue(aFrame, "time", 0), Utils.enumValue(Inherit, getValue(aFrame, "inherit", "Normal")));
                            }
                            timelines.push(timeline);
                        }
                    }
                }
            }
            if (map.ik) {
                for (var constraintName in map.ik) {
                    var constraintMap = map.ik[constraintName];
                    var keyMap = constraintMap[0];
                    if (!keyMap)
                        continue;
                    var constraint = skeletonData.findIkConstraint(constraintName);
                    if (!constraint)
                        throw new Error("IK Constraint not found: " + constraintName);
                    var constraintIndex = skeletonData.ikConstraints.indexOf(constraint);
                    var timeline = new IkConstraintTimeline(constraintMap.length, constraintMap.length << 1, constraintIndex);
                    var time = getValue(keyMap, "time", 0);
                    var mix = getValue(keyMap, "mix", 1);
                    var softness = getValue(keyMap, "softness", 0) * scale;
                    for (var frame = 0, bezier = 0;; frame++) {
                        timeline.setFrame(frame, time, mix, softness, getValue(keyMap, "bendPositive", true) ? 1 : -1, getValue(keyMap, "compress", false), getValue(keyMap, "stretch", false));
                        var nextMap = constraintMap[frame + 1];
                        if (!nextMap) {
                            timeline.shrink(bezier);
                            break;
                        }
                        var time2 = getValue(nextMap, "time", 0);
                        var mix2 = getValue(nextMap, "mix", 1);
                        var softness2 = getValue(nextMap, "softness", 0) * scale;
                        var curve = keyMap.curve;
                        if (curve) {
                            bezier = readCurve(curve, timeline, bezier, frame, 0, time, time2, mix, mix2, 1);
                            bezier = readCurve(curve, timeline, bezier, frame, 1, time, time2, softness, softness2, scale);
                        }
                        time = time2;
                        mix = mix2;
                        softness = softness2;
                        keyMap = nextMap;
                    }
                    timelines.push(timeline);
                }
            }
            if (map.transform) {
                for (var constraintName in map.transform) {
                    var timelineMap = map.transform[constraintName];
                    var keyMap = timelineMap[0];
                    if (!keyMap)
                        continue;
                    var constraint = skeletonData.findTransformConstraint(constraintName);
                    if (!constraint)
                        throw new Error("Transform constraint not found: " + constraintName);
                    var constraintIndex = skeletonData.transformConstraints.indexOf(constraint);
                    var timeline = new TransformConstraintTimeline(timelineMap.length, timelineMap.length * 6, constraintIndex);
                    var time = getValue(keyMap, "time", 0);
                    var mixRotate = getValue(keyMap, "mixRotate", 1);
                    var mixX = getValue(keyMap, "mixX", 1);
                    var mixY = getValue(keyMap, "mixY", mixX);
                    var mixScaleX = getValue(keyMap, "mixScaleX", 1);
                    var mixScaleY = getValue(keyMap, "mixScaleY", mixScaleX);
                    var mixShearY = getValue(keyMap, "mixShearY", 1);
                    for (var frame = 0, bezier = 0;; frame++) {
                        timeline.setFrame(frame, time, mixRotate, mixX, mixY, mixScaleX, mixScaleY, mixShearY);
                        var nextMap = timelineMap[frame + 1];
                        if (!nextMap) {
                            timeline.shrink(bezier);
                            break;
                        }
                        var time2 = getValue(nextMap, "time", 0);
                        var mixRotate2 = getValue(nextMap, "mixRotate", 1);
                        var mixX2 = getValue(nextMap, "mixX", 1);
                        var mixY2 = getValue(nextMap, "mixY", mixX2);
                        var mixScaleX2 = getValue(nextMap, "mixScaleX", 1);
                        var mixScaleY2 = getValue(nextMap, "mixScaleY", mixScaleX2);
                        var mixShearY2 = getValue(nextMap, "mixShearY", 1);
                        var curve = keyMap.curve;
                        if (curve) {
                            bezier = readCurve(curve, timeline, bezier, frame, 0, time, time2, mixRotate, mixRotate2, 1);
                            bezier = readCurve(curve, timeline, bezier, frame, 1, time, time2, mixX, mixX2, 1);
                            bezier = readCurve(curve, timeline, bezier, frame, 2, time, time2, mixY, mixY2, 1);
                            bezier = readCurve(curve, timeline, bezier, frame, 3, time, time2, mixScaleX, mixScaleX2, 1);
                            bezier = readCurve(curve, timeline, bezier, frame, 4, time, time2, mixScaleY, mixScaleY2, 1);
                            bezier = readCurve(curve, timeline, bezier, frame, 5, time, time2, mixShearY, mixShearY2, 1);
                        }
                        time = time2;
                        mixRotate = mixRotate2;
                        mixX = mixX2;
                        mixY = mixY2;
                        mixScaleX = mixScaleX2;
                        mixScaleY = mixScaleY2;
                        mixShearY = mixShearY2;
                        keyMap = nextMap;
                    }
                    timelines.push(timeline);
                }
            }
            if (map.path) {
                for (var constraintName in map.path) {
                    var constraintMap = map.path[constraintName];
                    var constraint = skeletonData.findPathConstraint(constraintName);
                    if (!constraint)
                        throw new Error("Path constraint not found: " + constraintName);
                    var constraintIndex = skeletonData.pathConstraints.indexOf(constraint);
                    for (var timelineName in constraintMap) {
                        var timelineMap = constraintMap[timelineName];
                        var keyMap = timelineMap[0];
                        if (!keyMap)
                            continue;
                        var frames_3 = timelineMap.length;
                        if (timelineName === "position") {
                            var timeline = new PathConstraintPositionTimeline(frames_3, frames_3, constraintIndex);
                            timelines.push(readTimeline12(timelineMap, timeline, 0, constraint.positionMode == 0 ? scale : 1));
                        }
                        else if (timelineName === "spacing") {
                            var timeline = new PathConstraintSpacingTimeline(frames_3, frames_3, constraintIndex);
                            timelines.push(readTimeline12(timelineMap, timeline, 0, constraint.spacingMode == 0 || constraint.spacingMode == 1 ? scale : 1));
                        }
                        else if (timelineName === "mix") {
                            var timeline = new PathConstraintMixTimeline(frames_3, frames_3 * 3, constraintIndex);
                            var time = getValue(keyMap, "time", 0);
                            var mixRotate = getValue(keyMap, "mixRotate", 1);
                            var mixX = getValue(keyMap, "mixX", 1);
                            var mixY = getValue(keyMap, "mixY", mixX);
                            for (var frame = 0, bezier = 0;; frame++) {
                                timeline.setFrame(frame, time, mixRotate, mixX, mixY);
                                var nextMap = timelineMap[frame + 1];
                                if (!nextMap) {
                                    timeline.shrink(bezier);
                                    break;
                                }
                                var time2 = getValue(nextMap, "time", 0);
                                var mixRotate2 = getValue(nextMap, "mixRotate", 1);
                                var mixX2 = getValue(nextMap, "mixX", 1);
                                var mixY2 = getValue(nextMap, "mixY", mixX2);
                                var curve = keyMap.curve;
                                if (curve) {
                                    bezier = readCurve(curve, timeline, bezier, frame, 0, time, time2, mixRotate, mixRotate2, 1);
                                    bezier = readCurve(curve, timeline, bezier, frame, 1, time, time2, mixX, mixX2, 1);
                                    bezier = readCurve(curve, timeline, bezier, frame, 2, time, time2, mixY, mixY2, 1);
                                }
                                time = time2;
                                mixRotate = mixRotate2;
                                mixX = mixX2;
                                mixY = mixY2;
                                keyMap = nextMap;
                            }
                            timelines.push(timeline);
                        }
                    }
                }
            }
            if (map.physics) {
                for (var constraintName in map.physics) {
                    var constraintMap = map.physics[constraintName];
                    var constraintIndex = -1;
                    if (constraintName.length > 0) {
                        var constraint = skeletonData.findPhysicsConstraint(constraintName);
                        if (!constraint)
                            throw new Error("Physics constraint not found: " + constraintName);
                        constraintIndex = skeletonData.physicsConstraints.indexOf(constraint);
                    }
                    for (var timelineName in constraintMap) {
                        var timelineMap = constraintMap[timelineName];
                        var keyMap = timelineMap[0];
                        if (!keyMap)
                            continue;
                        var frames_4 = timelineMap.length;
                        if (timelineName == "reset") {
                            var timeline2 = new PhysicsConstraintResetTimeline(frames_4, constraintIndex);
                            for (var frame = 0; keyMap != null; keyMap = timelineMap[frame + 1], frame++)
                                timeline2.setFrame(frame, getValue(keyMap, "time", 0));
                            timelines.push(timeline2);
                            continue;
                        }
                        var timeline = void 0;
                        if (timelineName == "inertia")
                            timeline = new PhysicsConstraintInertiaTimeline(frames_4, frames_4, constraintIndex);
                        else if (timelineName == "strength")
                            timeline = new PhysicsConstraintStrengthTimeline(frames_4, frames_4, constraintIndex);
                        else if (timelineName == "damping")
                            timeline = new PhysicsConstraintDampingTimeline(frames_4, frames_4, constraintIndex);
                        else if (timelineName == "mass")
                            timeline = new PhysicsConstraintMassTimeline(frames_4, frames_4, constraintIndex);
                        else if (timelineName == "wind")
                            timeline = new PhysicsConstraintWindTimeline(frames_4, frames_4, constraintIndex);
                        else if (timelineName == "gravity")
                            timeline = new PhysicsConstraintGravityTimeline(frames_4, frames_4, constraintIndex);
                        else if (timelineName == "mix")
                            timeline = new PhysicsConstraintMixTimeline(frames_4, frames_4, constraintIndex);
                        else
                            continue;
                        timelines.push(readTimeline12(timelineMap, timeline, 0, 1));
                    }
                }
            }
            if (map.attachments) {
                for (var attachmentsName in map.attachments) {
                    var attachmentsMap = map.attachments[attachmentsName];
                    var skin = skeletonData.findSkin(attachmentsName);
                    if (!skin)
                        throw new Error("Skin not found: " + attachmentsName);
                    for (var slotMapName in attachmentsMap) {
                        var slotMap = attachmentsMap[slotMapName];
                        var slot = skeletonData.findSlot(slotMapName);
                        if (!slot)
                            throw new Error("Slot not found: " + slotMapName);
                        var slotIndex = slot.index;
                        for (var attachmentMapName in slotMap) {
                            var attachmentMap = slotMap[attachmentMapName];
                            var attachment = skin.getAttachment(slotIndex, attachmentMapName);
                            for (var timelineMapName in attachmentMap) {
                                var timelineMap = attachmentMap[timelineMapName];
                                var keyMap = timelineMap[0];
                                if (!keyMap)
                                    continue;
                                if (timelineMapName == "deform") {
                                    var weighted = attachment.bones;
                                    var vertices = attachment.vertices;
                                    var deformLength = weighted ? vertices.length / 3 * 2 : vertices.length;
                                    var timeline = new DeformTimeline(timelineMap.length, timelineMap.length, slotIndex, attachment);
                                    var time = getValue(keyMap, "time", 0);
                                    for (var frame = 0, bezier = 0;; frame++) {
                                        var deform = void 0;
                                        var verticesValue = getValue(keyMap, "vertices", null);
                                        if (!verticesValue)
                                            deform = weighted ? Utils.newFloatArray(deformLength) : vertices;
                                        else {
                                            deform = Utils.newFloatArray(deformLength);
                                            var start = getValue(keyMap, "offset", 0);
                                            Utils.arrayCopy(verticesValue, 0, deform, start, verticesValue.length);
                                            if (scale != 1) {
                                                for (var i = start, n = i + verticesValue.length; i < n; i++)
                                                    deform[i] *= scale;
                                            }
                                            if (!weighted) {
                                                for (var i = 0; i < deformLength; i++)
                                                    deform[i] += vertices[i];
                                            }
                                        }
                                        timeline.setFrame(frame, time, deform);
                                        var nextMap = timelineMap[frame + 1];
                                        if (!nextMap) {
                                            timeline.shrink(bezier);
                                            break;
                                        }
                                        var time2 = getValue(nextMap, "time", 0);
                                        var curve = keyMap.curve;
                                        if (curve)
                                            bezier = readCurve(curve, timeline, bezier, frame, 0, time, time2, 0, 1, 1);
                                        time = time2;
                                        keyMap = nextMap;
                                    }
                                    timelines.push(timeline);
                                }
                                else if (timelineMapName == "sequence") {
                                    var timeline = new SequenceTimeline(timelineMap.length, slotIndex, attachment);
                                    var lastDelay = 0;
                                    for (var frame = 0; frame < timelineMap.length; frame++) {
                                        var delay = getValue(keyMap, "delay", lastDelay);
                                        var time = getValue(keyMap, "time", 0);
                                        var mode = SequenceMode[getValue(keyMap, "mode", "hold")];
                                        var index = getValue(keyMap, "index", 0);
                                        timeline.setFrame(frame, time, mode, index, delay);
                                        lastDelay = delay;
                                        keyMap = timelineMap[frame + 1];
                                    }
                                    timelines.push(timeline);
                                }
                            }
                        }
                    }
                }
            }
            if (map.drawOrder) {
                var timeline = new DrawOrderTimeline(map.drawOrder.length);
                var slotCount = skeletonData.slots.length;
                var frame = 0;
                for (var i = 0; i < map.drawOrder.length; i++, frame++) {
                    var drawOrderMap = map.drawOrder[i];
                    var drawOrder = null;
                    var offsets = getValue(drawOrderMap, "offsets", null);
                    if (offsets) {
                        drawOrder = Utils.newArray(slotCount, -1);
                        var unchanged = Utils.newArray(slotCount - offsets.length, 0);
                        var originalIndex = 0, unchangedIndex = 0;
                        for (var ii = 0; ii < offsets.length; ii++) {
                            var offsetMap = offsets[ii];
                            var slot = skeletonData.findSlot(offsetMap.slot);
                            if (!slot)
                                throw new Error("Slot not found: " + slot);
                            var slotIndex = slot.index;
                            while (originalIndex != slotIndex)
                                unchanged[unchangedIndex++] = originalIndex++;
                            drawOrder[originalIndex + offsetMap.offset] = originalIndex++;
                        }
                        while (originalIndex < slotCount)
                            unchanged[unchangedIndex++] = originalIndex++;
                        for (var ii = slotCount - 1; ii >= 0; ii--)
                            if (drawOrder[ii] == -1)
                                drawOrder[ii] = unchanged[--unchangedIndex];
                    }
                    timeline.setFrame(frame, getValue(drawOrderMap, "time", 0), drawOrder);
                }
                timelines.push(timeline);
            }
            if (map.events) {
                var timeline = new EventTimeline(map.events.length);
                var frame = 0;
                for (var i = 0; i < map.events.length; i++, frame++) {
                    var eventMap = map.events[i];
                    var eventData = skeletonData.findEvent(eventMap.name);
                    if (!eventData)
                        throw new Error("Event not found: " + eventMap.name);
                    var event_6 = new Event(Utils.toSinglePrecision(getValue(eventMap, "time", 0)), eventData);
                    event_6.intValue = getValue(eventMap, "int", eventData.intValue);
                    event_6.floatValue = getValue(eventMap, "float", eventData.floatValue);
                    event_6.stringValue = getValue(eventMap, "string", eventData.stringValue);
                    if (event_6.data.audioPath) {
                        event_6.volume = getValue(eventMap, "volume", 1);
                        event_6.balance = getValue(eventMap, "balance", 0);
                    }
                    timeline.setFrame(frame, event_6);
                }
                timelines.push(timeline);
            }
            var duration = 0;
            for (var i = 0, n = timelines.length; i < n; i++)
                duration = Math.max(duration, timelines[i].getDuration());
            skeletonData.animations.push(new Animation(name, timelines, duration));
        };
        return class_65;
    }());
    var LinkedMesh2 = (function () {
        function class_66(mesh, skin, slotIndex, parent, inheritDeform) {
            this.mesh = mesh;
            this.skin = skin;
            this.slotIndex = slotIndex;
            this.parent = parent;
            this.inheritTimeline = inheritDeform;
        }
        return class_66;
    }());
    function readTimeline12(keys, timeline, defaultValue, scale) {
        var keyMap = keys[0];
        var time = getValue(keyMap, "time", 0);
        var value = getValue(keyMap, "value", defaultValue) * scale;
        var bezier = 0;
        for (var frame = 0;; frame++) {
            timeline.setFrame(frame, time, value);
            var nextMap = keys[frame + 1];
            if (!nextMap) {
                timeline.shrink(bezier);
                return timeline;
            }
            var time2 = getValue(nextMap, "time", 0);
            var value2 = getValue(nextMap, "value", defaultValue) * scale;
            if (keyMap.curve)
                bezier = readCurve(keyMap.curve, timeline, bezier, frame, 0, time, time2, value, value2, scale);
            time = time2;
            value = value2;
            keyMap = nextMap;
        }
    }
    function readTimeline22(keys, timeline, name1, name2, defaultValue, scale) {
        var keyMap = keys[0];
        var time = getValue(keyMap, "time", 0);
        var value1 = getValue(keyMap, name1, defaultValue) * scale;
        var value2 = getValue(keyMap, name2, defaultValue) * scale;
        var bezier = 0;
        for (var frame = 0;; frame++) {
            timeline.setFrame(frame, time, value1, value2);
            var nextMap = keys[frame + 1];
            if (!nextMap) {
                timeline.shrink(bezier);
                return timeline;
            }
            var time2 = getValue(nextMap, "time", 0);
            var nvalue1 = getValue(nextMap, name1, defaultValue) * scale;
            var nvalue2 = getValue(nextMap, name2, defaultValue) * scale;
            var curve = keyMap.curve;
            if (curve) {
                bezier = readCurve(curve, timeline, bezier, frame, 0, time, time2, value1, nvalue1, scale);
                bezier = readCurve(curve, timeline, bezier, frame, 1, time, time2, value2, nvalue2, scale);
            }
            time = time2;
            value1 = nvalue1;
            value2 = nvalue2;
            keyMap = nextMap;
        }
    }
    function readCurve(curve, timeline, bezier, frame, value, time1, time2, value1, value2, scale) {
        if (curve == "stepped") {
            timeline.setStepped(frame);
            return bezier;
        }
        var i = value << 2;
        var cx1 = curve[i];
        var cy1 = curve[i + 1] * scale;
        var cx2 = curve[i + 2];
        var cy2 = curve[i + 3] * scale;
        timeline.setBezier(bezier, frame, value, time1, value1, cx1, cy1, cx2, cy2, time2, value2);
        return bezier + 1;
    }
    function getValue(map, property, defaultValue) {
        return map[property] !== void 0 ? map[property] : defaultValue;
    }
    (function () {
        if (typeof Math.fround === "undefined") {
            Math.fround = function (array) {
                return function (x) {
                    return array[0] = x, array[0];
                };
            }(new Float32Array(1));
        }
    })();
    return __toCommonJS(index_exports);
})();

return spine;
})();
