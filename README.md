# Quiz Mờ

Web ôn tập trắc nghiệm với giao diện trắng đen và hiệu ứng kính mờ.

- [Mở Quiz Mờ](https://quiz-mo-pearl.vercel.app/)
- Máy chủ plugin ChatGPT dùng Streamable HTTP tại `https://quiz-mo-pearl.vercel.app/mcp`.

## Tạo quiz với ChatGPT

Mở Plugins trong ChatGPT và chọn Add custom MCP server. Đặt tên Quiz Mờ, dán địa chỉ máy chủ và chọn No authentication. Tạo plugin, cài đặt và gọi @Quiz Mờ trong cuộc trò chuyện Work. Công cụ `create_quiz` nhận nội dung câu hỏi do ChatGPT soạn và trả link làm bài. Em cũng có thể bấm **Tạo quiz** trên web để lấy câu lệnh mẫu, dán JSON hoặc mở tệp `.json`.

Mỗi quiz có tối đa 30 câu. Link mang nội dung quiz. Ai có link đều mở được quiz. Thư viện và điểm được lưu trong trình duyệt đang dùng. Quiz tạo qua ChatGPT được thêm vào thư viện khi mở link, không tự bắt đầu làm bài. Mở lại link đã nhập không xóa tiến độ cũ.

Một quiz có thể trộn các dạng câu hỏi. Chọn **Định dạng câu lệnh** trong hộp **Tạo quiz** để lấy câu lệnh tương ứng.

| Dạng | Trường dữ liệu của câu hỏi |
| --- | --- |
| Một đáp án | `type: "single"` (có thể bỏ), `options` và `answerIndex` |
| Nhiều đáp án | `type: "multiple"`, `options` và `answerIndices` chứa từ hai chỉ số đúng |
| Đúng / Sai | `type: "true_false"`, `answer` là `true` hoặc `false`, tùy chọn `options` theo thứ tự đúng rồi sai |
| Điền đáp án | `type: "short_answer"`, `acceptedAnswers` chứa các cách trả lời được chấp nhận, `hint` là gợi ý ngắn |

Các chỉ số đáp án bắt đầu từ 0. Câu điền đáp án giữ nguyên dấu khi so với mẫu và bỏ qua khác biệt về chữ hoa, chữ thường và khoảng trắng thừa. Với câu hỏi nghĩa tiếng Việt của từ vựng tiếng Pháp, thêm `vocabularyTerm` chứa từ hoặc cụm từ tiếng Pháp và viết đề bằng tiếng Việt. Quiz Mờ nhận các biến thể có sẵn trong `acceptedAnswers` và dùng Gemini đối chiếu nghĩa khi cần. Quiz cũ có mẫu đề hỏi nghĩa tiếng Việt được hiển thị bằng tiếng Việt khi nhận diện được từ vựng. Sau lần sai đầu, câu điền hiện gợi ý và cho sửa một lần. Sửa đúng được tính đúng. Nếu sai tiếp, quiz hiện đáp án và lời giải để người học tự chuyển câu. MCP hướng dẫn ChatGPT tự tạo gợi ý cho câu điền. Quiz thiếu gợi ý dùng gợi ý tự động.

Với câu đọc mã C++, đặt mã trong trường `code` để giữ thụt lề và tô màu cú pháp. Câu chọn một có mã chấp nhận tối đa tám lựa chọn. Rê chuột vào phần đề hoặc dùng bàn phím để hiện nút **Sao chép**, nút luôn hiện trên màn hình cảm ứng. **Tạo quiz → Mở tệp .json** nhận nhiều tệp quiz cùng lúc hoặc một tệp thư viện Quiz Mờ có thư mục.

## Xóa quiz

Giữ thẻ quiz rồi thả trong vùng góc dưới bên phải. Có thể nhấn phím Delete khi nút làm quiz đang được chọn bằng bàn phím. Nút Hoàn tác khôi phục quiz và điểm đã lưu.

## Sắp xếp thư viện

Bấm **Tạo thư mục**, giữ thẻ quiz rồi kéo vào ô thư mục sáng lên trong khay thả. Nút thư mục trên thẻ mở hộp chọn nơi chuyển đến và cho phép ghim quiz lên đầu. Chọn **Không gắn thư mục** để bỏ phân loại. Khi xóa thư mục, các quiz trở về **Gần đây** và giữ nguyên điểm.

**Gần đây** hiển thị mọi quiz chưa phân loại và các quiz đã mở hôm nay theo ngày trên thiết bị, ưu tiên bài vừa làm. Mỗi thư mục có tìm kiếm và sắp xếp theo ngày nhập, tên hoặc lần làm gần nhất. Bảng số câu cho phép chuyển thẳng đến một câu và phân biệt câu đã chấm với câu chưa làm. Quiz chưa trả lời câu nào được xáo trộn và mở ở câu 1. Bài đang làm dở giữ nguyên thứ tự câu, câu trả lời đã chọn hoặc đã chấm và vị trí đang làm. Mở lại bài đã hoàn thành sẽ bắt đầu lượt mới và giữ điểm cao nhất.

Khi chọn đáp án, ứng dụng chấm ngay. Với câu nhiều đáp án, chọn đủ số lượng được yêu cầu để chấm. Câu điền đáp án dùng Enter hoặc nút gửi. Thứ tự lựa chọn được xáo trộn cùng lượt làm mới và giữ nguyên khi làm tiếp. Trả lời đúng sẽ tự chuyển đến câu chưa làm tiếp theo sau một giây hoặc hiện kết quả nếu đã hoàn thành. Trả lời sai sẽ giữ câu hiện tại để xem giải thích. Điều hướng thủ công hủy lần chuyển tự động đang chờ. Quiz từng đạt điểm tối đa nằm cuối mục **Gần đây**.

## Dịch khi làm quiz

Bấm **Dịch câu hỏi** để tự nhận diện ngôn ngữ và xem bản dịch tiếng Việt ngay trong thẻ câu hỏi. Bản dịch có sẵn đầy đủ dùng được khi ngoại tuyến. Với quiz chưa có bản dịch hoặc còn lặp nguyên văn, Quiz Mờ gửi cả đề và các lựa chọn đến Gemini 3.1 Flash-Lite. Nội dung trùng nguyên văn được ẩn để không lặp chữ.

Lần đầu bấm dịch trong quiz, ứng dụng ưu tiên câu đang mở và đồng thời dịch trước các câu còn lại theo từng nhóm tối đa 6 câu. Bản dịch lưu trong trình duyệt để bật ngay khi cần, kể cả khi tải lại trang. Nếu câu đang được dịch ở chế độ nền, nút dịch sử dụng chung yêu cầu đang chạy. Khi chuyển câu, ứng dụng tự ẩn bản dịch.

Để bật dịch mới, tạo API key từ dự án Free Tier trong Google AI Studio. Trên Vercel, thêm `GEMINI_API_KEY` dạng Secret vào môi trường Production của dự án Quiz Mờ rồi triển khai lại. Khi chạy cục bộ, đặt biến `GEMINI_API_KEY` trong môi trường chạy Node.

Trong dữ liệu quiz, khai báo `sourceLanguage` ở cấp quiz và tùy chọn `vi` ở mỗi câu. Trường `vi` gồm `prompt` và `options` tiếng Việt theo đúng thứ tự của câu gốc. Câu điền đáp án chỉ cần `vi.prompt`.

## Dùng trên iPhone

Mở bằng Safari, chọn **Chia sẻ → Thêm vào MH chính**, bật **Mở dưới dạng ứng dụng web** nếu Safari hiển thị tùy chọn, rồi bấm **Thêm**. Sau lần tải đầu tiên khi có mạng, có thể mở lại ứng dụng để làm các quiz đã lưu ngay cả khi ngoại tuyến.

Trong ứng dụng đã cài đặt, phần trên dùng nền liền với nội dung, các nút có vùng chạm lớn hơn và ứng dụng hạn chế zoom khi chạm đôi hoặc chạm hai ngón tay. Trình duyệt web thông thường vẫn cho phép zoom.

### Chuyển thư viện giữa laptop và iPhone

Trên laptop, mở **Đồng bộ → Hiện mã QR**. Trên iPhone, mở Quiz Mờ từ màn hình chính, chọn **Đồng bộ → Quét QR**, cấp quyền camera rồi hướng máy vào mã trên laptop. Dữ liệu tự nhập, bao gồm quiz, thư mục, tiến độ, điểm cao nhất, thứ tự câu/đáp án và bản dịch đã lưu. Đồng bộ sẽ gộp quiz trùng theo nội dung (các bản sao độc lập giữ mã riêng), giữ điểm cao nhất và ưu tiên tiến độ đã làm gần nhất.

Quiz nhỏ và thư viện nhỏ dùng một QR chứa dữ liệu nén trực tiếp, kể cả khi ngoại tuyến. Với thư viện lớn, ứng dụng mã hóa AES-GCM trên thiết bị rồi gửi dữ liệu đã mã hóa đến Cloudflare R2 Standard. Mã QR duy nhất chứa mã nhận và khóa giải mã; máy chủ không nhận khóa. Mã có hiệu lực 30 phút, dữ liệu hết hạn được dọn khi có lượt chuyển mới hoặc bằng quy tắc vòng đời R2 sau một ngày. Nếu không có mạng hoặc đã hết hạn mức miễn phí, ứng dụng tự chuyển sang QR nhiều khung.

Nút **Chia sẻ** ở màn hình quiz mở mã QR cho riêng quiz đó; người nhận quét trong Quiz Mờ để lưu quiz chưa làm vào thư viện, không tự mở bài. Không gửi điểm cá nhân, tiến độ hay thư mục của người chia sẻ. Nếu quiz đó đã có trên thiết bị nhận, bản mới có mã riêng để giữ nguyên bản cũ và tiến độ cũ. Chỉ hiển thị QR cho người được phép nhận.

### Giới hạn chi phí Cloudflare

R2 đã có sẵn trên tài khoản; không thay đổi gói thanh toán. Worker và Durable Object SQLite chạy trên Workers Free. Bucket riêng `quiz-mo-transfer` ở chế độ riêng tư, lớp Standard; Worker `quiz-mo-r2-transfer` giới hạn toàn bộ lượt chuyển ở 50 lần ghi / ngày UTC, 500 lần đọc / ngày UTC, tối đa 128 MiB dữ liệu có thể tồn tại đồng thời, và tối đa khoảng 8 MiB dữ liệu mã hóa mỗi lần. Khi vượt giới hạn, Worker từ chối thay vì tiếp tục gọi R2. Giới hạn miễn phí R2 áp dụng cho tổng mức sử dụng của cả tài khoản, không riêng Quiz Mờ; Cloudflare có thể tính phí nếu các ứng dụng khác tiêu hết phần hạn mức còn lại. Không bật Workers Paid. Nguồn của Worker và kiểm thử quota nằm trong `cloudflare/`.

Mã QR được tạo bằng qrcode 1.5.4 và đọc bằng jsQR 1.4.0, đóng gói trong `public/assets/qr-vendor.js`. Giấy phép của các thư viện nằm trong `public/assets/qr-vendor-license.txt`.

Nút ở góc trên bên phải đổi giao diện sáng và tối. Tạo quiz và kết nối ChatGPT từ trang thư viện. Ở màn hình kết quả, **Ôn câu sai** mở lại những câu trả lời sai trong lượt vừa làm với chức năng dịch được tắt. Kết thúc lượt ôn, điểm và các đáp án được cập nhật trên toàn bộ quiz. Nút **Xóa quiz** trên màn hình kết quả chỉ xuất hiện khi đạt điểm tối đa.

## Chạy trên máy

Cần Node.js 24. Chạy `npm ci` và `npm run dev`, rồi mở `http://localhost:3000`. Có thể thay cổng bằng biến môi trường `PORT`.

## Deploy Vercel

Chọn Framework Preset Other và thư mục đầu ra `public`. Vercel tự nhận các hàm Node ở `api/mcp.js` và `api/translate.js`. Cấu hình chuyển `/mcp` đến hàm tạo quiz trong `vercel.json`.
