// FILE: src/jsGames/ManorMysteries/MNStory.js
/**
 * Cốt truyện "Người Bí Ẩn" (anh duyệt 11/12/2026, làm 12/12) - dữ liệu chữ, EN + VI. Từ khoá *...* tô màu (anh 12/12 "nhấn nhá
 * highlight chỗ cần"), câu rất ngắn (người chơi ngại đọc).
 *   - Dinh thự Ashford; 20 năm trước Lord Arthur chết ở nhà thuyền (đồng hồ dừng 3:15), xé di chúc thành 15 mảnh.
 *   - Mỗi chương = một nơi trên bản đồ, có một NGƯỜI GIỮ CHÌA (KEEPER) trong 16 người: phá 9 chuyện lẻ để được tin.
 *   - Vụ 10 = vụ chốt: thủ phạm là TAY SAI của Vị Khách (tên theo dữ liệu vụ), khai một chi tiết (CONFESS).
 *   - Chương thắng (WON): lấy được mảnh di chúc (FRAG) - đọc được, chỉ đường tới nơi sau.
 *   - Chương thua 3, 6, 9, 12, 14: Vị Khách tới trước, để lại thư trêu (TAUNT) + một DẤU VẾT (CLUE) về hắn -> bảng chứng cứ + ván đoán.
 *   - Chương 15: ô lưới cuối gọi tên Gilbert (tài xế) - Người Bí Ẩn (anh chọn tên 12/12); ghép đủ 15 mảnh.
 * Không ai chết: vụ lẻ là trộm, phá, chơi khăm; nạn nhân lấy trong 16 người (tools/mn/story-cast.js).
 */
var MNStory = (function () {
    var LOST = [3, 6, 9, 12, 14];
    // người giữ chìa mỗi nơi (tên trong MNData.CAST)
    var KEEPER = ['Ambrose', 'Agatha', 'Dorothy', 'Clara', 'Basil', 'Beatrice', 'Edmund', 'Edna', 'Colonel Crane', 'Gilbert',
                  'Doyle', 'Greta', 'Hugo', 'Felix', 'Harriet'];
    // tên vụ chốt theo nơi (EN = khoá dữ liệu; VI ở MNText.TITLE_VI). Ảnh hồ sơ: MNLobby.TITLE_PIC
    var KEY_TITLE = ['The Secret Shelf', 'An Extra Place Card', 'The Empty Orchid Pot', 'The Confession Box', 'The Sealed Vintage',
                     'The Silent Sonata', 'Hoofprints at Dawn', 'The Burnt Recipe', 'Quarter Past Three', 'The Drifting Boat',
                     'The Scratched Portrait', 'The Bell Board', "A Comet's Map", 'Lost in the Maze', 'The Stranger'];
    // dấu vết về Vị Khách (5 chương thua) và nghi phạm khớp dấu vết nào (ván đoán công bằng: chỉ Gilbert khớp đủ 5)
    var CLUE_OF = { 3: 0, 6: 1, 9: 2, 12: 3, 14: 4 };
    var MATCH = { 'Gilbert': [0, 1, 2, 3, 4], 'Doyle': [1, 3], 'Edmund': [0, 4], 'Felix': [0, 1], 'Colonel Crane': [2], 'Florence': [2], 'Hugo': [3] };
    var MASTER = 'Gilbert';
    // kẻ bị thuê ở vụ chốt mỗi chương (anh 13/12 "đổi bớt Doyle, kịch bản hợp lí"): mỗi chương một người, hợp nơi + lời khai;
    // tools/mn/story-cast.js áp vào gói vụ (đổi danh tính ô hung thủ, lời giải giữ nguyên). Chương 15 = chính Gilbert.
    var HELPER = ['Doyle', 'Beatrice', 'Felix', 'Dorothy', 'Edmund', 'Ambrose', 'Colonel Crane', 'Edna', 'Hugo', 'Greta', 'Florence',
                  'Basil', 'Clara', 'Agatha', 'Gilbert'];

    var EN = {
        place: ['the *Library*', 'the *Ballroom*', 'the *Greenhouse*', 'the *Chapel*', 'the *Wine Cellar*', 'the *Music Room*', 'the *Stables*',
                'the *Kitchens*', 'the *Clock Tower*', 'the *Boathouse*', 'the *Gallery*', "the *Servants' Hall*", 'the *Observatory*',
                'the *Hedge Maze*', 'the *Master Suite*'],
        // lời dẫn mở chương (bóng thoại Hale ở popup chương): mảnh di chúc giấu ở nơi này + nguồn chỉ đường (mảnh trước / thư Người Bí Ẩn)
        story: ['Arthur\'s will was torn into *15 pieces*. The first hides in the *Library*!',
                'The last piece pointed to the *Ballroom*. *Piece 2* is hidden here!',
                'The will spoke of *orchids*: the *Greenhouse*! Find *piece 3*.',
                'The *{V}*\'s letter named the *Chapel*. Find *piece 4* before him!',
                'The will said the *cellar* remembers. *Piece 5* waits below!',
                'Let the *music* guide us: the *Music Room*! Find *piece 6*.',
                'The *{V}* is heading to the *Stables*. Beat him to *piece 7*!',
                'The will told us to ask the *Kitchens*. *Piece 8* is in there!',
                'The *clock* will tell! *Piece 9* is in the *Clock Tower*.',
                'The *{V}* waits at the *Boathouse*, where *Arthur* died. Find *piece 10*!',
                'The will pointed to the *Gallery*. *Piece 11* hides among the portraits!',
                'The *servants* hid the portrait. *Piece 12* is in the *Servants\' Hall*!',
                'The *{V}* said to watch the *stars*: the *Observatory*! Find *piece 13*.',
                'The will said: go through the *maze*. *Piece 14* is in the *Hedge Maze*!',
                'One piece left, in the *Master Suite*. Time to *unmask* the *{V}*!'],
        // lời khai tay sai (vụ 10)
        confess: ['I confess! A letter paid me to hide the *will piece*.',
                  'A letter paid me. Then I heard a *car engine*!',
                  'I gave the piece to a hand in a *leather glove*.',
                  'Another letter with a *black seal*. I was scared!',
                  'He promised to pay my *debts*. So I helped him.',
                  'I left the key out. I only saw a *leather glove*.',
                  'His letter knew *every coach time*. Strange!',
                  'He knows when we all *come and go*. Like a *driver*.',
                  'The letter was written with the *left hand*.',
                  'The letter smelled of *petrol*. I asked nothing.',
                  'He paid me to scratch the *children\'s faces* off.',
                  'I only carried a box to the *garage*!',
                  'No more letters! Watch who *drives at night*.',
                  'He said the last piece is in *Lady Violet\'s jewel box*.',
                  'Yes. I am the *{V}*. Ashford was always *mine*.'],
        // mảnh di chúc (chương thắng; chương thua = null)
        frag: ['"I, *Arthur Ashford*, leave this house to *my two children*... the rest is where we *danced*."',
               '"...my brother *Victor* must never be master here... look among my *orchids*."',
               null,
               '"...on the night of the storm, someone cut the *boat\'s rope*... the *cellar* remembers."',
               '"...my children, *a boy and a girl*, must learn the truth... let *music* guide you."',
               null,
               '"...I fear for my life. *Victor* knows I found the letters... ask the *kitchens*."',
               '"...*Violet* knows where the last piece lies... the *clock* will tell."',
               null,
               '"...if I die at the *boathouse*, it was *no accident*... see the *gallery*."',
               '"...their faces are in our *family portrait*... the *servants* hid it."',
               null,
               '"...my son loved *engines*, my daughter loved the *stars*... go through the *maze*."',
               null,
               '"...Ashford belongs to *Harriet* and *Gilbert*. Forgive me, my children."'],
        // thư trêu (chương thua)
        taunt: { 3: '*Too slow*, detective. This piece is *mine*. Go pray at the *chapel*.',
                 6: '*Bravo*. But I\'m always *one step ahead*. See you at the *stables*.',
                 9: '*Tick tock*, detective. Time is on *my* side. The *boathouse* waits.',
                 12: 'You\'re *close*. Too close. Look at the *stars* while you can.',
                 14: '*One piece* left. Come and *find me*, detective.' },
        clue: ['A smear of *engine oil* on the letter.', 'The paper smells of *leather gloves*.', 'The writing slants: a *left-handed* writer.',
               'Tucked inside the *guest pick-up schedule*.', 'The *wax seal* has a scratch like a *car key*.'],
        clueName: ['Engine oil', 'Leather gloves', 'Left-handed', 'Pick-up schedule', 'Car key'],
        // hồ sơ nghi phạm (bảng chứng cứ) - mở khi đã gặp người đó
        note: { 'Gilbert': 'The *chauffeur*. Drives every guest. *Leather gloves*. *Left-handed*.',
                'Doyle': 'Wears *gloves*. Keeps the *house schedule*.',
                'Edmund': 'Owns a *motor car*. *Oil* on his cuffs.',
                'Felix': 'Fixes the mower: *oily hands*, *leather* work gloves.',
                'Colonel Crane': 'Writes with his *left hand*.',
                'Florence': 'Paints *left-handed*.',
                'Hugo': 'Keeps the *guest list* and every date.' },
        // ván đoán: Hale trả lời mơ hồ (không nói đúng sai)
        guessQ: 'Who is the *{V}*?', guessLater: 'DECIDE LATER', guessPick: 'I SUSPECT THIS ONE', unknown: 'Someone unseen',
        guessReply: ['Hmm... *possible*. We need more proof.', 'Interesting. Let\'s keep an *eye* on them.', 'Bold. The *clues* will tell.'],
        // kết
        reveal: 'The *{V}* is *Gilbert*, the chauffeur!',
        journey: 'Your guesses', guessCh: 'Chapter {0}: *{1}*', journeySub: 'Each time *the Stranger* got away, you named a suspect.',
        noGuess: 'No guess', score: '{0} / 5 CORRECT', chipCh: 'CH {0}',
        caseNo: 'CASE FILE No. {0}', fileTitle: 'The Stranger', fCulprit: 'CULPRIT:', fMotive: 'MOTIVE:', fOutcome: 'OUTCOME:', vCulprit: '*Gilbert*, the Chauffeur',
        vMotive: 'Save his father\'s will from *Victor*', vOutcome: '*Victor* arrested',
        titles: ['Sharp Detective', 'Good Detective', 'Just in Time', 'Brilliantly Fooled'],
        titleSub: ['You saw through him *early*!', 'You found him *before the end*.', 'Caught him at the *last moment*!',
                   'He fooled everyone... *even you*!'],
        fragTitle: 'WILL FRAGMENT {0}/15', tauntTitle: 'A SEALED LETTER', confessTitle: '{0} CONFESSES', newClue: 'NEW CLUE', willTab: 'THE WILL',
        boardTitle: 'EVIDENCE BOARD',
        // tên kẻ chủ mưu: chữ hắn tự ký ({V} trong mọi câu) - đổi tên chỉ sửa 1 dòng này + VI
        villain: 'Stranger',
        // bảng chương / chốt chương / bảng chứng cứ (MNStoryUI)
        trkFirst: '*Nice start*, partner! On to the next case.',
        trkMid: ['*Good work*! Keep it going.', '*Sharp eyes*, partner! Next one.', 'We\'re getting *closer*. Keep going!', '*Halfway* there! Don\'t stop now.', 'The file is getting *thick*. Onward!', '*Well done*! Another one awaits.'],
        trkKey: 'The *key case* is next. Stay *sharp*!', reward: 'Reward: will fragment *{0}/15*',
        keyCase: 'KEY CASE', cont: 'CONTINUE', who: 'WHO IS IT?', evidence: 'EVIDENCE', found: 'Will pieces found: *{0}/15*',
        sign: '- The {V}', pickHint: 'Tap the one you *suspect*. A wrong guess is *OK*!', unknownNote: 'Someone we have *not met* yet...',
        stolenNote: 'Piece {0} was *stolen*. We\'ll get it back!', lockedNote: 'Piece {0}: finish *chapter {0}* to find it.',
        clueHead: 'CLUES', clueOne: 'CLUE', suspectsHead: 'SUSPECTS', clueLocked: 'No clue here *yet*.', noSuspect: 'No suspects *yet*.',
        boardHint: 'Tap a *piece*, a *clue* or a *suspect* to read it.', endTitle: 'CASE CLOSED',
        fragHale: 'The will points to {0}. Onward, partner!', comicWho: 'Who sent it?', tooLate: 'TOO LATE!', comicFirst: 'He got there *first*!', comicLeft: 'He left us a *letter*... and a *clue*!', chGuide: 'Next stop: {0}! Tap here to go, partner.', comicTitle: 'CHAPTER {0} SOLVED', gotIt: 'GOT IT', boardHint2: 'Match the *clues* to a *suspect*.',
        tour1: 'These are the *will pieces*. Find all *15* to save the manor!',
        tour2: 'Each time the *{V}* steals a piece, he leaves a *clue*. Pinned here!',
        tour3: 'Match *clues* to *suspects*, then guess who the *{V}* is!', comicHale: 'Piece *{0}/15*! Next: {1}.', comicLast: 'Piece *{0}/15*! The will is *complete*!',
        trkZero: 'A *new place* to search. Let\'s begin, partner!', trkDone: 'Chapter *solved*! Replay any case. Rewards were *already claimed*.', trkChest: 'Chapter *solved*! Your *chest* is waiting - open it!',
        rewardGot: 'Will fragment *{0}/15*: *claimed*', rewardLost: 'Piece *{0}* was taken by the *{V}*', close: 'CLOSE', rewardS: 'Will fragment\n*{0}/15*', rewardGotS: 'Fragment *{0}/15*\n*claimed*', rewardLostS: 'Piece *{0}*\n*taken*',
        replayNote: 'Replay: rewards already claimed'
    };

    var VI = {
        place: ['*Thư Viện*', '*Phòng Khiêu Vũ*', '*Nhà Kính*', '*Nhà Nguyện*', '*Hầm Rượu*', '*Phòng Nhạc*', '*Chuồng Ngựa*', '*Nhà Bếp*',
                '*Tháp Đồng Hồ*', '*Nhà Thuyền*', '*Phòng Tranh*', '*Khu Gia Nhân*', '*Đài Thiên Văn*', '*Mê Cung Cây*', '*Phòng Chủ Nhân*'],
        story: ['Di chúc của *Lord Arthur* bị xé thành *15 mảnh*. Mảnh đầu giấu trong *Thư Viện*!',
                'Mảnh trước chỉ tới *Phòng Khiêu Vũ*. *Mảnh số 2* giấu ở đây!',
                'Di chúc nhắc tới *vườn lan*: *Nhà Kính*! Tìm *mảnh số 3*.',
                'Thư của *{V}* nhắc tới *Nhà Nguyện*. Tìm *mảnh số 4* trước hắn!',
                'Di chúc nói *hầm rượu* còn nhớ. *Mảnh số 5* ở dưới đó!',
                'Để *tiếng nhạc* dẫn đường: *Phòng Nhạc*! Tìm *mảnh số 6*.',
                '*{V}* hẹn ta ở *Chuồng Ngựa*. Lấy *mảnh số 7* trước hắn!',
                'Di chúc bảo hỏi *Nhà Bếp*. *Mảnh số 8* ở trong đó!',
                '*Đồng hồ* sẽ nói! *Mảnh số 9* ở *Tháp Đồng Hồ*.',
                '*{V}* đợi ở *Nhà Thuyền*, nơi *Lord Arthur* qua đời. Tìm *mảnh số 10*!',
                'Di chúc chỉ tới *Phòng Tranh*. *Mảnh số 11* giấu giữa các bức chân dung!',
                '*Gia nhân* đã giấu bức chân dung. *Mảnh số 12* ở *Khu Gia Nhân*!',
                '*{V}* bảo ngắm *sao trời*: *Đài Thiên Văn*! Tìm *mảnh số 13*.',
                'Di chúc bảo đi qua *mê cung*. *Mảnh số 14* ở *Mê Cung Cây*!',
                'Còn một mảnh, ở *Phòng Chủ Nhân*. Đến lúc *lật mặt* *{V}*!'],
        confess: ['Tôi khai! Có lá thư thuê tôi giấu *mảnh di chúc*.',
                  'Có thư thuê tôi. Rồi tôi nghe tiếng *xe nổ máy*!',
                  'Tôi đưa mảnh giấy cho bàn tay *đeo găng da*.',
                  'Lại thư *niêm sáp đen*. Tôi sợ lắm!',
                  'Hắn hứa trả *nợ* cho tôi. Nên tôi giúp hắn.',
                  'Tôi để chìa ngoài cửa. Chỉ thấy một *găng da*.',
                  'Thư hắn biết rõ *giờ xe đón* từng người. Lạ thật!',
                  'Hắn biết giờ *đi về* của mọi người. Như *tài xế* vậy.',
                  'Thư được viết bằng *tay trái*.',
                  'Lá thư có mùi *xăng*. Tôi không hỏi gì.',
                  'Hắn thuê tôi cào mặt *hai đứa trẻ* trên tranh.',
                  'Tôi chỉ mang một cái hộp ra *nhà xe*!',
                  'Tôi không nhận thư nữa! Để ý kẻ *lái xe ban đêm*.',
                  'Hắn nói mảnh cuối ở *hộp trang sức phu nhân Violet*.',
                  'Phải. Ta là *{V}*. Ashford vốn là *của ta*.'],
        frag: ['"Ta, *Arthur Ashford*, để lại dinh thự cho *hai con ta*... phần còn lại ở nơi ta từng *khiêu vũ*."',
               '"...em trai ta, *Victor*, không được làm chủ nơi này... hãy tìm giữa *vườn lan*."',
               null,
               '"...đêm bão ấy, có kẻ cắt *dây thuyền*... *hầm rượu* còn nhớ."',
               '"...các con ta, *một trai một gái*, phải biết sự thật... để *tiếng nhạc* dẫn đường."',
               null,
               '"...ta lo cho tính mạng mình. *Victor* biết ta đã thấy những lá thư... hỏi *nhà bếp*."',
               '"...*Violet* biết mảnh cuối ở đâu... *đồng hồ* sẽ nói."',
               null,
               '"...nếu ta chết ở *nhà thuyền*, đó *không phải tai nạn*... xem *phòng tranh*."',
               '"...mặt các con ta ở trong *chân dung gia đình*... *gia nhân* đã giấu nó."',
               null,
               '"...con trai ta mê *máy móc*, con gái ta mê *sao trời*... hãy đi qua *mê cung*."',
               null,
               '"...Ashford thuộc về *Harriet* và *Gilbert*. Tha lỗi cho cha, các con."'],
        taunt: { 3: '*Chậm* rồi! Mảnh này *của ta*. Ra *nhà nguyện* mà cầu nguyện đi.',      // anh 15/12: thư 2 dòng -> câu gọn hơn
                 6: '*Giỏi lắm*. Nhưng ta luôn *đi trước một bước*. Hẹn ở *chuồng ngựa*.',
                 9: '*Tích tắc*, thám tử. Thời gian là *của ta*. *Nhà thuyền* đang đợi.',
                 12: 'Ngươi *gần* lắm rồi. Gần quá. Ngắm *sao trời* khi còn kịp.',
                 14: 'Còn *một mảnh*. Đến mà *tìm ta*, thám tử.' },
        clue: ['Mép thư dính *vết dầu máy*.', 'Giấy thư có *mùi găng da*.', 'Nét chữ nghiêng: người viết *thuận tay trái*.',
               'Thư kẹp trong *lịch đón khách*.', '*Dấu sáp* có vết xước như *chìa khoá xe*.'],
        clueName: ['Dầu máy', 'Găng da', 'Thuận tay trái', 'Lịch đón khách', 'Chìa khoá xe'],
        note: { 'Gilbert': '*Tài xế*. Đưa đón mọi khách. *Găng da*. *Thuận tay trái*.',
                'Doyle': 'Luôn đeo *găng tay*. Giữ *lịch của cả nhà*.',
                'Edmund': 'Có *xe hơi riêng*. Cổ tay áo dính *dầu*.',
                'Felix': 'Hay sửa máy cắt cỏ: *tay dính dầu*, găng *da* làm vườn.',
                'Colonel Crane': 'Viết bằng *tay trái*.',
                'Florence': 'Vẽ bằng *tay trái*.',
                'Hugo': 'Giữ *danh sách khách* và mọi lịch hẹn.' },
        guessQ: 'Ai là *{V}*?', guessLater: 'ĐỂ SAU', guessPick: 'TÔI NGHI NGƯỜI NÀY', unknown: 'Người chưa lộ mặt',
        guessReply: ['Hừm... *có lý*. Nhưng ta cần thêm bằng chứng.', 'Thú vị. Hãy *để mắt* tới người này.', 'Táo bạo đấy. *Dấu vết* sẽ trả lời.'],
        reveal: '*{V}* chính là *Gilbert*, người tài xế!',
        journey: 'Lượt đoán của bạn', guessCh: 'Chương {0}: *{1}*', journeySub: 'Mỗi lần *Người Bí Ẩn* thoát, bạn đã đoán một người.',
        noGuess: 'Không đoán', score: '{0} / 5 ĐÚNG', chipCh: 'CH. {0}',
        caseNo: 'HỒ SƠ SỐ {0}', fileTitle: 'Người Bí Ẩn', fCulprit: 'THỦ PHẠM:', fMotive: 'ĐỘNG CƠ:', fOutcome: 'KẾT CỤC:', vCulprit: '*Gilbert*, người tài xế',
        vMotive: 'Giữ di chúc của cha khỏi tay *Victor*', vOutcome: '*Victor* bị bắt',
        titles: ['Thám Tử Sắc Bén', 'Thám Tử Giỏi', 'Kịp Giờ', 'Bị Lừa Ngoạn Mục'],
        titleSub: ['Bạn nhìn thấu hắn *từ rất sớm*!', 'Bạn tìm ra hắn *trước khi kết thúc*.', 'Bắt kịp hắn *phút chót*!',
                   'Hắn lừa được tất cả... *cả bạn nữa*!'],
        fragTitle: 'MẢNH DI CHÚC {0}/15', tauntTitle: 'THƯ NIÊM PHONG', confessTitle: '{0} KHAI', newClue: 'DẤU VẾT MỚI', willTab: 'DI CHÚC',
        boardTitle: 'BẢNG CHỨNG CỨ',
        villain: 'Người Bí Ẩn',
        trkFirst: '*Khởi đầu tốt*, cộng sự! Sang vụ tiếp nào.',
        trkMid: ['*Làm tốt lắm*! Giữ phong độ nhé.', '*Mắt tinh* đấy, cộng sự! Vụ tiếp nào.', 'Ta đang tới *gần* rồi. Cố lên!', 'Được *nửa đường* rồi! Đừng dừng lại.', 'Hồ sơ *dày dần* rồi. Tiếp tục nào!', '*Giỏi lắm*! Vụ khác đang chờ.'],
        trkKey: '*Vụ chốt* đến rồi. *Tỉnh táo* nhé!', reward: 'Phần thưởng: mảnh di chúc *{0}/15*',
        keyCase: 'VỤ CHỐT', cont: 'TIẾP TỤC', who: 'LÀ AI?', evidence: 'CHỨNG CỨ', found: 'Đã có *{0}/15* mảnh di chúc',
        sign: '- {V}', pickHint: 'Chạm người bạn *nghi*. Đoán sai cũng *không sao*!', unknownNote: 'Một người ta *chưa gặp*...',
        stolenNote: 'Mảnh {0} đã *bị cướp*. Ta sẽ lấy lại!', lockedNote: 'Mảnh {0}: xong *chương {0}* sẽ tìm thấy.',
        clueHead: 'DẤU VẾT', clueOne: 'DẤU VẾT', suspectsHead: 'NGHI PHẠM', clueLocked: '*Chưa có* dấu vết ở đây.', noSuspect: '*Chưa có* nghi phạm.',
        boardHint: 'Chạm *mảnh di chúc*, *dấu vết* hay *nghi phạm* để đọc.', endTitle: 'KHÉP HỒ SƠ',
        fragHale: 'Di chúc chỉ tới {0}. Đi thôi, cộng sự!', comicWho: 'Ai đã gửi?', tooLate: 'CHẬM MẤT RỒI!', comicFirst: 'Hắn tới *trước* rồi!', comicLeft: 'Hắn để lại *thư*... và một *dấu vết*!', chGuide: 'Điểm đến tiếp theo: {0}! Chạm vào đây nhé, cộng sự.', comicTitle: 'XONG CHƯƠNG {0}', gotIt: 'ĐÃ HIỂU', boardHint2: 'Đối chiếu *dấu vết* với *nghi phạm*.',
        tour1: 'Đây là các *mảnh di chúc*. Tìm đủ *15 mảnh* để cứu dinh thự!',
        tour2: '*{V}* cướp mảnh nào cũng để lại *dấu vết*. Ghim ở đây!',
        tour3: 'Đối chiếu *dấu vết* với *nghi phạm*, rồi đoán ai là *{V}*!', comicHale: 'Mảnh *{0}/15*! Tiếp theo: {1}.', comicLast: 'Mảnh *{0}/15*! Di chúc đã *đủ*!',
        trkZero: '*Nơi mới* cần lục soát. Bắt đầu thôi, cộng sự!', trkDone: 'Chương đã *xong*! Chơi lại vụ nào cũng được, quà đã *nhận rồi*.', trkChest: 'Xong chương rồi! *Rương quà* đang chờ - mở ngay nào!',
        rewardGot: 'Mảnh di chúc *{0}/15*: *đã nhận*', rewardLost: 'Mảnh *{0}* đã bị *{V}* lấy mất', close: 'ĐÓNG', rewardS: 'Mảnh di chúc\n*{0}/15*', rewardGotS: 'Mảnh *{0}/15*\n*đã nhận*', rewardLostS: 'Mảnh *{0}*\n*bị lấy mất*',
        replayNote: 'Chơi lại: quà vụ này đã nhận rồi'
    };

    // {V} = tên kẻ chủ mưu (villain) thay sẵn một lần mỗi bảng
    function subV(o, v) {
        if (typeof o === 'string') return o.replace(/\{V\}/g, v);
        if (!o || typeof o !== 'object') return o;
        var r = o instanceof Array ? [] : {};
        for (var k in o) if (o.hasOwnProperty(k)) r[k] = subV(o[k], v);
        return r;
    }
    var _tv = {};
    function T() {
        var vi = typeof MNText !== 'undefined' && MNText.lang && MNText.lang() === 'vi', raw = vi ? VI : EN, k = vi ? 'vi' : 'en';
        if (!_tv[k] || _tv[k]._v !== raw.villain) { _tv[k] = subV(raw, raw.villain); _tv[k]._v = raw.villain; }
        return _tv[k];
    }

    // ---------------------------------------------------------------- trạng thái (hồ sơ MNSave.story: fin = cảnh chốt chương đã xem,
    // guess = { chương thua: tên nghi } - khoá sau khi chọn)
    function st() {
        var p = MNSave.get();
        if (!p.story || typeof p.story !== 'object') p.story = {};
        if (!p.story.fin || typeof p.story.fin !== 'object') p.story.fin = {};
        if (!p.story.guess || typeof p.story.guess !== 'object') p.story.guess = {};
        return p.story;
    }
    function done(c) { return MNProgress.chapter(c).complete; }
    /** Mảnh di chúc đã có (chương thắng đã xong): [số chương]. Chương 15 xong = thu lại cả 5 mảnh bị cướp. */
    function frags() {
        var out = [], n = MNProgress.chapters(), all = n >= 15 && done(15);
        for (var c = 1; c <= n; c++) if (done(c) && (won(c) || all)) out.push(c);
        return out;
    }
    /** Dấu vết về Vị Khách đã có (chương thua đã xong): [chỉ số dấu vết 0..4]. */
    function clues() { var out = []; for (var i = 0; i < LOST.length; i++) if (done(LOST[i])) out.push(CLUE_OF[LOST[i]]); return out; }
    /** Chương đã xong mà chưa xem cảnh chốt (nhỏ nhất) | 0. */
    function pending() { var n = MNProgress.chapters(); for (var c = 1; c <= n; c++) if (done(c) && !st().fin[c]) return c; return 0; }
    function seen(c) { st().fin[c] = 1; MNSave.flush(); }
    /** Cờ hướng dẫn truyện (lần đầu): flag(k) đọc, flag(k, v) ghi. */
    function flag(k, v) { var t = st(); if (!t.tut || typeof t.tut !== 'object') t.tut = {}; if (v === undefined) return t.tut[k]; t.tut[k] = v; MNSave.flush(); return v; }
    /** Ghi lượt đoán sau chương thua c (1 lần, khoá). name = tên nghi phạm | '' (người chưa lộ mặt). */
    function guess(c, name) { var g = st().guess; if (g[c] === undefined) { g[c] = name || ''; MNSave.flush(); } return g[c]; }
    function guessOf(c) { var g = st().guess[c]; return g === undefined ? null : g; }
    /** Chương thua đầu tiên đoán đúng (Gilbert) | 0. */
    function firstRight() { for (var i = 0; i < LOST.length; i++) if (st().guess[LOST[i]] === MASTER) return LOST[i]; return 0; }
    /** Nghi phạm đưa lên bảng đoán: người có hồ sơ (MATCH) đã gặp trong các vụ đã giải + "người chưa lộ mặt" ('' cuối). */
    function board() {
        var met = {}, p = MNSave.get(), out = [];
        for (var lv in p.solved) if (p.solved.hasOwnProperty(lv)) for (var k in p.solved[lv]) if (p.solved[lv].hasOwnProperty(k)) {
            var info = MNLevels.info ? MNLevels.info(lv, +k) : null;
            if (info && info.chars) for (var i = 0; i < info.chars.length; i++) met[info.chars[i].name] = 1;
        }
        for (var nm in MATCH) if (MATCH.hasOwnProperty(nm) && met[nm]) out.push(nm);
        out.push('');
        return out;
    }
    function won(c) { return LOST.indexOf(c) < 0; }
    /** Danh hiệu cuối game theo chương đầu tiên đoán đúng (null = chưa lần nào): 0 sắc bén (3-6), 1 giỏi (9-12), 2 kịp giờ (14), 3 bị lừa. */
    function titleOf(firstRight) { return !firstRight ? 3 : firstRight <= 6 ? 0 : firstRight <= 12 ? 1 : 2; }

    return { LOST: LOST, HELPER: HELPER, KEEPER: KEEPER, KEY_TITLE: KEY_TITLE, CLUE_OF: CLUE_OF, MATCH: MATCH, MASTER: MASTER, EN: EN, VI: VI,
             T: T, won: won, titleOf: titleOf, frags: frags, clues: clues, pending: pending, seen: seen, flag: flag, guess: guess, guessOf: guessOf,
             firstRight: firstRight, board: board };
})();
