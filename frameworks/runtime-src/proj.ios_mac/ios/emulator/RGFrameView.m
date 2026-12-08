/** RGFrameView — xem .h. */
#if !__has_feature(objc_arc)
#error "RGFrameView.m phai bien dich voi -fobjc-arc"
#endif

#import "RGFrameView.h"

// Shader biên dịch lúc chạy từ chuỗi: khỏi phải thêm .metal vào build phase của project
// cocos cũ. Một hình chữ nhật 4 đỉnh, toạ độ đỉnh do CPU tính sẵn theo tỉ lệ khung.
static NSString *const kShaderSrc = @
    "#include <metal_stdlib>\n"
    "using namespace metal;\n"
    "struct VOut { float4 pos [[position]]; float2 uv; };\n"
    "vertex VOut rg_vs(uint vid [[vertex_id]], constant float4 *v [[buffer(0)]]) {\n"
    "  VOut o; o.pos = float4(v[vid].xy, 0, 1); o.uv = v[vid].zw; return o; }\n"
    "fragment float4 rg_fs(VOut in [[stage_in]], texture2d<float> t [[texture(0)]],\n"
    "                      sampler s [[sampler(0)]]) { return float4(t.sample(s, in.uv).rgb, 1); }\n";

@interface RGFrameView () <MTKViewDelegate>
@end

@implementation RGFrameView {
    id<MTLCommandQueue> _queue;
    id<MTLRenderPipelineState> _pipeline;
    id<MTLSamplerState> _sampler;
    // 3 texture xoay vòng: không ghi đè texture mà GPU có thể còn đang đọc ở khung trước.
    id<MTLTexture> _texs[3];
    int _texIdx;
    id<MTLTexture> _tex;      // texture đang hiển thị (= _texs[_texIdx])
    RgFrameQueue *_frames;
    uint64_t _lastSeq;
    float _aspect;
    uint64_t _uploaded;
}

- (instancetype)initWithFrame:(CGRect)frame
{
    id<MTLDevice> dev = MTLCreateSystemDefaultDevice();
    if (!dev) return nil;
    if (!(self = [super initWithFrame:frame device:dev])) return nil;
    self.colorPixelFormat = MTLPixelFormatBGRA8Unorm;
    self.clearColor = MTLClearColorMake(0, 0, 0, 1);
    self.framebufferOnly = YES;
    self.preferredFramesPerSecond = 60;   // ProMotion: giữ 60, khung core 50/60 Hz
    self.enableSetNeedsDisplay = NO;
    self.paused = NO;
    self.delegate = self;
    self.userInteractionEnabled = NO;
    _queue = [dev newCommandQueue];

    NSError *err = nil;
    id<MTLLibrary> lib = [dev newLibraryWithSource:kShaderSrc options:nil error:&err];
    if (!lib) { NSLog(@"RGFrameView: shader loi %@", err); return nil; }
    MTLRenderPipelineDescriptor *pd = [MTLRenderPipelineDescriptor new];
    pd.vertexFunction = [lib newFunctionWithName:@"rg_vs"];
    pd.fragmentFunction = [lib newFunctionWithName:@"rg_fs"];
    pd.colorAttachments[0].pixelFormat = self.colorPixelFormat;
    _pipeline = [dev newRenderPipelineStateWithDescriptor:pd error:&err];
    if (!_pipeline) { NSLog(@"RGFrameView: pipeline loi %@", err); return nil; }

    MTLSamplerDescriptor *sd = [MTLSamplerDescriptor new];
    sd.minFilter = MTLSamplerMinMagFilterLinear;
    sd.magFilter = MTLSamplerMinMagFilterLinear;
    sd.sAddressMode = MTLSamplerAddressModeClampToEdge;
    sd.tAddressMode = MTLSamplerAddressModeClampToEdge;
    _sampler = [dev newSamplerStateWithDescriptor:sd];
    _aspect = 4.0f / 3.0f;
    return self;
}

- (void)attachFrames:(RgFrameQueue *)frames aspect:(float)aspect
{
    _frames = frames;
    _lastSeq = 0;
    [self setAspect:aspect];
}

- (void)setAspect:(float)aspect
{
    _aspect = aspect > 0.01f ? aspect : 4.0f / 3.0f;
}

- (void)detach
{
    _frames = NULL;
    self.paused = YES;
}

- (uint64_t)uploadedFrames { return _uploaded; }

- (void)mtkView:(MTKView *)view drawableSizeWillChange:(CGSize)size { }

- (void)uploadLatest
{
    if (!_frames) return;
    const RgFrame *f = rg_frame_queue_acquire(_frames);
    if (!f || f->seq == _lastSeq || f->width == 0 || f->height == 0) return;
    _texIdx = (_texIdx + 1) % 3;
    id<MTLTexture> t = _texs[_texIdx];
    if (!t || t.width != f->width || t.height != f->height) {
        MTLTextureDescriptor *td = [MTLTextureDescriptor
            texture2DDescriptorWithPixelFormat:MTLPixelFormatRGBA8Unorm
                                         width:f->width height:f->height mipmapped:NO];
        td.usage = MTLTextureUsageShaderRead;
        // Shared: CPU ghi thẳng (replaceRegion) — Apple GPU dùng bộ nhớ chung.
        td.storageMode = MTLStorageModeShared;
        t = [self.device newTextureWithDescriptor:td];
        _texs[_texIdx] = t;
    }
    _tex = t;
    [_tex replaceRegion:MTLRegionMake2D(0, 0, f->width, f->height)
            mipmapLevel:0 withBytes:f->rgba bytesPerRow:f->width * 4];
    _lastSeq = f->seq;
    _uploaded++;
}

- (void)drawInMTKView:(MTKView *)view
{
    if (_frames && self.aspectProvider) [self setAspect:self.aspectProvider()];
    [self uploadLatest];
    MTLRenderPassDescriptor *rp = view.currentRenderPassDescriptor;
    id<CAMetalDrawable> drawable = view.currentDrawable;
    if (!rp || !drawable) return;
    id<MTLCommandBuffer> cb = [_queue commandBuffer];
    id<MTLRenderCommandEncoder> enc = [cb renderCommandEncoderWithDescriptor:rp];
    if (_tex) {
        // Giữ tỉ lệ khung, căn giữa (tính trên kích thước drawable, đơn vị pixel).
        CGSize ds = view.drawableSize;
        float vw = (float)ds.width, vh = (float)ds.height;
        float w = vw, h = vw / _aspect;
        if (h > vh) { h = vh; w = vh * _aspect; }
        float sx = w / vw, sy = h / vh;
        float oy = self.alignTop ? 1.0f - sy : 0.0f;   // NDC y lên trên
        float verts[16] = {
            -sx, oy - sy, 0, 1,
             sx, oy - sy, 1, 1,
            -sx, oy + sy, 0, 0,
             sx, oy + sy, 1, 0,
        };
        [enc setRenderPipelineState:_pipeline];
        [enc setVertexBytes:verts length:sizeof(verts) atIndex:0];
        [enc setFragmentTexture:_tex atIndex:0];
        [enc setFragmentSamplerState:_sampler atIndex:0];
        [enc drawPrimitives:MTLPrimitiveTypeTriangleStrip vertexStart:0 vertexCount:4];
    }
    [enc endEncoding];
    [cb presentDrawable:drawable];
    [cb commit];
}

@end
