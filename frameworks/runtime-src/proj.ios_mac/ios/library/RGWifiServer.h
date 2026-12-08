/**
 * RGWifiServer — "Wi-Fi Transfer" của Thư viện iOS: máy chủ HTTP/1.1 tối giản trên Network.framework (nw_listener),
 * không thư viện ngoài. Cổng 8080 (bận thì 8081…8090), mọi giao diện mạng; URL hiện cho người dùng lấy IPv4 của en0
 * (getifaddrs).
 *
 *   GET  /              trang upload (nền tối, kéo-thả nhiều tệp, thanh tiến độ, danh sách đã nhận; tiếng Anh)
 *   GET  /api/state     {"received":[tên], "games":n}
 *   POST /upload        thân thô (?name=<tên> hoặc header X-File-Name)  — curl --data-binary @x.nes ".../upload?name=x.nes"
 *                       hoặc multipart/form-data (nhiều tệp)           — curl -F file=@x.nes .../upload
 *                       -> JSON {"ok","added":[gameId],"duplicates","failed":[{"file","reason"}],"files":[...]}
 *
 * Thân ghi thẳng ra tệp tạm theo từng mẩu (không giữ cả tệp trong RAM), trần 2 GB / yêu cầu và phải còn chỗ trống.
 * Nhận xong mỗi tệp -> fileHandler (RGLibrary importItems, nguồn "wifi"). Một kết nối = một yêu cầu
 * (Connection: close). Biên dịch -fobjc-arc.
 */
#import <Foundation/Foundation.h>

@interface RGWifiServer : NSObject

/** Nhận một lô tệp tạm (đã đóng): items như RGLibrary importItems (path, name, owned=YES). Gọi done(result JSON
 *  dict) khi nhập xong — máy chủ trả result cho trình duyệt. Gọi trên luồng chính. */
@property (nonatomic, copy) void (^filesHandler)(NSArray<NSDictionary *> *items, void (^done)(NSDictionary *result));
/** Số game hiện có (cho /api/state). Gọi trên luồng chính. */
@property (nonatomic, copy) NSInteger (^gameCount)(void);
/** Trạng thái đổi (bật / tắt / nhận thêm tệp) — luồng chính. */
@property (nonatomic, copy) void (^onChange)(void);

@property (nonatomic, readonly) BOOL on;
@property (nonatomic, readonly, copy) NSString *url;     // "" khi tắt
@property (nonatomic, readonly, copy) NSString *error;   // "" khi không lỗi
@property (nonatomic, readonly) NSArray<NSString *> *received;

- (void)start;
- (void)stop;

/** IPv4 của en0 (Wi-Fi); không có thì en* khác; không có thì nil. */
+ (NSString *)wifiAddress;

@end
