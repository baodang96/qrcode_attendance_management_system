# Hướng dẫn xây dựng hệ thống AI MVP-1 theo P0–P3

Tài liệu này mô tả cách xây dựng AI theo từng bước P0–P3 để áp dụng cho các hệ thống khác. Với cách này, MVP-1 là một chatbot có thể trả lời dựa trên tài liệu của hệ thống, dẫn nguồn và giữ lịch sử hội thoại.

Có thể áp dụng cho hệ thống bán hàng, trường học, bệnh viện hoặc quản lý sự kiện bằng cách thay nguồn kiến thức và quy tắc nghiệp vụ.

## P0 — Xác định chatbot làm gì và thiết kế luồng

Trước khi viết code, cần trả lời những câu sau:

- Ai sẽ sử dụng chatbot?
- Chatbot giải đáp những chủ đề nào?
- Kiến thức lấy từ đâu: FAQ, quy định, hướng dẫn sử dụng hay dữ liệu nghiệp vụ?
- Người nào được xem nguồn nào?
- Khi thiếu thông tin, chatbot phải phản hồi thế nào?
- Có cần lưu lịch sử, dẫn nguồn, retry và cancel không?

Ví dụ với hệ thống trường học: MVP đầu tiên chỉ giải đáp quy chế học vụ và hướng dẫn đăng ký môn dựa trên tài liệu đã duyệt. Tra cứu điểm cá nhân có thể triển khai ở giai đoạn tiếp theo.

Sau đó thống nhất các thành phần:

| Thành phần | Trách nhiệm |
|---|---|
| Giao diện chat | Nhập câu hỏi, hiển thị câu trả lời, nguồn và trạng thái |
| Backend chat | Xác thực người dùng, lưu hội thoại và tin nhắn |
| Bộ xử lý AI | Chuẩn bị context, tìm tài liệu, gọi model và kiểm tra kết quả |
| Kho kiến thức | Lưu tài liệu, các đoạn nội dung và chỉ mục tìm kiếm |
| LLM provider | Sinh câu trả lời từ câu hỏi và context được cung cấp |

**Đầu ra P0:** phạm vi MVP, sơ đồ luồng, thiết kế dữ liệu, API contract và danh sách tình huống cần kiểm thử.

Các thành phần này có thể nằm trong cùng một backend theo module. Khi hệ thống lớn hơn mới cần tách thành các service độc lập.

## P1 — Xây phần lõi gọi AI

Mục tiêu là tạo được một bộ xử lý AI ổn định để những tính năng sau tái sử dụng.

Luồng cơ bản:

```text
Nhận yêu cầu
  → kiểm tra đầu vào và giới hạn
  → chuẩn bị prompt
  → gọi model
  → kiểm tra kết quả
  → ghi trạng thái và usage
  → trả kết quả
```

Các phần cần xây:

- **Provider adapter:** gom việc gọi model vào một lớp/module, ví dụ `generate(messages, config)`. Những phần khác của ứng dụng gọi qua module này.
- **Prompt template:** định nghĩa vai trò, cách trả lời, định dạng đầu ra và cách xử lý khi không biết.
- **Cấu hình:** model, API key, timeout, giới hạn token và số lần retry.
- **Run/job:** theo dõi một lần xử lý với trạng thái như `QUEUED`, `RUNNING`, `SUCCEEDED`, `FAILED`.
- **Kiểm tra output:** phát hiện câu trả lời rỗng hoặc JSON sai cấu trúc.
- **Usage và lỗi:** ghi lượng token, thời gian xử lý, chi phí nếu có và mã lỗi an toàn.

Nếu xử lý bất đồng bộ, yêu cầu được lưu thành job để worker thực hiện. Điều này giúp người dùng không phải giữ một HTTP request chờ quá lâu và cho phép khôi phục công việc sau restart.

**Đầu ra P1:** gửi một yêu cầu thử nghiệm, nhận được kết quả từ model thật; các tình huống timeout, lỗi provider và retry được xử lý rõ ràng.

## P2 — Kết nối AI vào chức năng chat hoàn chỉnh

Khi bộ lõi hoạt động, xây trải nghiệm người dùng từ giao diện đến database.

Luồng một lượt chat:

```text
Người dùng gửi câu hỏi
  → backend lưu tin nhắn
  → tạo lượt xử lý AI
  → worker lấy lịch sử liên quan
  → gọi model
  → lưu câu trả lời
  → cập nhật giao diện
```

Những việc cần xử lý ở bước này:

| Việc cần làm | Mục đích |
|---|---|
| Tạo và mở lại hội thoại | Người dùng tiếp tục được cuộc trò chuyện |
| Lưu message người dùng và assistant | Reload trang vẫn còn lịch sử |
| Giới hạn context gửi model | Kiểm soát chi phí và độ dài đầu vào |
| Gắn ID cho message và run | Tránh tạo trùng khi gửi lại request |
| Hiển thị trạng thái xử lý | Người dùng biết AI đang chờ, đang chạy hay lỗi |
| Retry/cancel | Người dùng xử lý được lượt thất bại hoặc không còn cần thiết |
| Polling hoặc realtime | Cập nhật kết quả khi AI xử lý xong |
| Kiểm tra quyền hội thoại | Người dùng chỉ đọc được lịch sử được phép |

Một nguyên tắc quan trọng: **chỉ hiển thị câu trả lời là đã hoàn tất sau khi backend lưu thành công**. Nếu kết quả được giao lại nhiều lần, backend vẫn chỉ lưu một câu trả lời cho lượt đó.

**Đầu ra P2:** người dùng đăng nhập, mở chat, gửi câu hỏi, nhận câu trả lời, reload vẫn thấy lịch sử; lỗi và mất kết nối có cách khôi phục.

## P3 — Bổ sung RAG để AI trả lời bằng kiến thức của hệ thống

Đây là bước giúp chatbot trả lời đúng tài liệu riêng. RAG có hai quy trình: **chuẩn bị tài liệu** và **trả lời câu hỏi**.

Quy trình chuẩn bị tài liệu:

```text
Nhập tài liệu
  → kiểm tra và duyệt nội dung
  → làm sạch văn bản
  → chia thành các đoạn nhỏ
  → tạo embedding cho từng đoạn
  → lưu đoạn văn + vector + metadata
  → kích hoạt để sử dụng
```

Embedding là biểu diễn nội dung thành các con số, phục vụ tìm những đoạn có ý nghĩa gần với câu hỏi. Metadata nên chứa tên tài liệu, phiên bản, phạm vi quyền, trạng thái và thời gian hiệu lực.

Quy trình trả lời:

```text
Câu hỏi người dùng
  → tạo embedding cho câu hỏi
  → tìm các đoạn liên quan trong phạm vi được phép
  → đưa câu hỏi + lịch sử cần thiết + các đoạn đó vào prompt
  → model sinh câu trả lời
  → kiểm tra và gắn nguồn
  → lưu, trả về giao diện
```

Ví dụ người dùng hỏi: “Hạn đăng ký môn là ngày nào?”

Hệ thống tìm đoạn quy định chứa hạn đăng ký, đưa đoạn đó cho model và yêu cầu trả lời dựa trên nội dung được cung cấp. Giao diện hiển thị câu trả lời kèm tên tài liệu để người dùng kiểm tra.

Các quy tắc cần có:

- Chỉ tìm và gửi cho model tài liệu người dùng được phép xem.
- Chỉ dùng nguồn đã duyệt, đang active và còn hiệu lực.
- Không tìm thấy căn cứ thì trả lời chưa đủ thông tin hoặc hỏi làm rõ.
- Câu trả lời về quy định phải có nguồn hỗ trợ.
- Tài liệu cập nhật cần tạo phiên bản và lập chỉ mục lại.
- Tài liệu bị thu hồi phải ngừng được sử dụng ngay.
- Nội dung trong tài liệu được xem là dữ liệu, không được phép thay đổi chỉ dẫn hệ thống.

**Đầu ra P3:** chatbot trả lời được câu hỏi thực tế bằng nguồn của hệ thống, hiển thị nguồn, xử lý đúng khi thiếu tài liệu và không làm lộ nguồn ngoài quyền.

## Thứ tự thực hiện

| Bước | Kết quả cần đạt trước khi đi tiếp |
|---|---|
| P0 | Biết rõ chatbot phục vụ ai, trả lời gì, dùng nguồn nào và kiểm quyền ra sao |
| P1 | Backend gọi được model thật, quản lý cấu hình, lỗi và lượt xử lý |
| P2 | Có chat hoàn chỉnh với lịch sử, trạng thái và khôi phục |
| P3 | Có nhập nguồn, tìm kiếm tài liệu, trả lời có dẫn nguồn và kiểm thử chất lượng |

Để nghiệm thu MVP-1, nên chuẩn bị câu hỏi có đáp án và nguồn chuẩn, câu hỏi thiếu dữ liệu, cùng các ca truy cập sai quyền. Kiểm tra cả độ đúng của câu trả lời, độ đúng của citation, khả năng từ chối suy đoán và luồng sử dụng hoàn chỉnh qua giao diện.
