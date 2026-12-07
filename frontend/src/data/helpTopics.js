// Help-centre content (Vietnamese). Answers describe features that exist in the GoBox app;
// anything that depends on a business rule not fixed yet (fees, refund amounts) is left general.
// Each answer is a list of paragraphs. Ids are used in URLs: /help/:topicId#:faqId

export const SUPPORT_CONTACT = {
  phone: "0945419867",
  phoneDisplay: "0945 419 867",
  email: "hotrogobox@gmail.com",
  zalo: "https://zalo.me/0945419867",
  hours: "07:00 – 21:00 mỗi ngày",
};

export const HELP_TOPICS = [
  {
    id: "tai-khoan",
    icon: "person",
    title: "Tài khoản",
    summary: "Đăng ký, đăng nhập, mã OTP và thông tin cá nhân",
    faqs: [
      {
        id: "dang-ky",
        q: "Đăng ký tài khoản GoBox như thế nào?",
        a: [
          "Trên trang chủ, rê chuột (hoặc chạm) vào nút “Đăng nhập / Đăng ký” ở góc phải, chọn “Đăng ký ngay”.",
          "Điền họ tên, email, số điện thoại, số CCCD và mật khẩu, đồng ý điều khoản rồi nhấn “Đăng ký”. GoBox gửi mã OTP 6 số tới email của bạn — nhập mã này để kích hoạt tài khoản.",
          "Bạn cũng có thể đăng ký nhanh bằng tài khoản Google.",
        ],
      },
      {
        id: "khong-nhan-otp",
        q: "Tôi không nhận được mã OTP thì phải làm sao?",
        a: [
          "Kiểm tra hộp thư Spam/Quảng cáo và chắc chắn email đã nhập đúng.",
          "Chờ hết thời gian đếm ngược rồi nhấn “Gửi lại mã”. Nếu vẫn không nhận được, hãy gọi hotline hoặc gửi email cho GoBox để được hỗ trợ.",
        ],
      },
      {
        id: "khong-dang-nhap",
        q: "Tại sao tôi không đăng nhập được?",
        a: [
          "Kiểm tra lại email, mật khẩu và phím Caps Lock. Nếu hệ thống báo tài khoản chưa kích hoạt, hãy chọn “Nhập mã OTP” để hoàn tất kích hoạt.",
          "Nếu bạn quên mật khẩu, hiện tại vui lòng liên hệ hotline hoặc email GoBox để được hỗ trợ khôi phục.",
        ],
      },
      {
        id: "google-bo-sung",
        q: "Đăng nhập bằng Google có cần bổ sung thông tin không?",
        a: [
          "Có. Để đặt kho và làm thủ tục nhận kho, tài khoản cần có số điện thoại và số CCCD. Nếu tài khoản Google của bạn chưa có, hệ thống sẽ nhắc bạn cập nhật trong “Hồ sơ cá nhân”.",
        ],
      },
      {
        id: "doi-thong-tin",
        q: "Tôi muốn thay đổi thông tin cá nhân?",
        a: ["Đăng nhập, mở menu tài khoản ở góc phải và chọn “Hồ sơ cá nhân” để cập nhật thông tin hoặc đổi mật khẩu."],
      },
    ],
  },
  {
    id: "dat-kho",
    icon: "warehouse",
    title: "Đặt thuê kho",
    summary: "Chọn kích thước, đặt chỗ, giữ chỗ và hủy đơn",
    faqs: [
      {
        id: "chon-kich-thuoc",
        q: "Tôi nên chọn kho kích thước nào?",
        a: [
          "GoBox có 5 quy mô: tủ lưu trữ cá nhân 1 m², kho tiêu chuẩn S 3 m², M 6 m², L 10 m² và kho doanh nghiệp XL 16 m².",
          "Xem mô tả từng loại ở mục “Dịch vụ” trên trang chủ. Khi đặt kho, bạn có thể nhập thể tích đồ cần gửi để hệ thống gợi ý kích thước phù hợp.",
        ],
      },
      {
        id: "cach-dat",
        q: "Đặt thuê kho như thế nào?",
        a: [
          "Đăng nhập, chọn “Thuê ô kho”, sau đó chọn cơ sở, loại kho, ngày bắt đầu và thời hạn thuê. Hệ thống hiển thị giá tạm tính trước khi bạn xác nhận.",
          "Xác nhận và thanh toán để hoàn tất đặt chỗ. Đơn đặt của bạn hiển thị trong “Kho của tôi & Đơn đặt”.",
        ],
      },
      {
        id: "giu-cho",
        q: "Đơn đặt chưa thanh toán được giữ chỗ bao lâu?",
        a: [
          "Đơn đặt chưa thanh toán chỉ được giữ chỗ trong một khoảng thời gian giới hạn. Quá thời gian này, đơn tự hủy và ô kho được mở lại cho khách khác — hãy thanh toán ngay sau khi đặt.",
        ],
      },
      {
        id: "huy-dat",
        q: "Tôi có thể hủy đơn đặt kho không?",
        a: [
          "Có thể hủy đơn đặt khi chưa nhận kho: vào “Kho của tôi & Đơn đặt”, mở chi tiết đơn và chọn hủy. Khoản hoàn (nếu có) được tính theo chính sách hiện hành của GoBox.",
        ],
      },
    ],
  },
  {
    id: "thanh-toan",
    icon: "payments",
    title: "Thanh toán & hóa đơn",
    summary: "VietQR, tiền cọc, hóa đơn và lịch sử thanh toán",
    faqs: [
      {
        id: "phuong-thuc",
        q: "GoBox hỗ trợ hình thức thanh toán nào?",
        a: [
          "GoBox nhận thanh toán bằng chuyển khoản qua mã VietQR. Quét mã bằng ứng dụng ngân hàng, giữ nguyên số tiền và nội dung chuyển khoản; hệ thống tự xác nhận khi nhận được tiền.",
        ],
      },
      {
        id: "chua-cap-nhat",
        q: "Tôi đã chuyển khoản nhưng đơn chưa được cập nhật?",
        a: [
          "Việc xác nhận thường mất vài phút. Nếu sau đó đơn vẫn chưa cập nhật, hãy gửi yêu cầu hỗ trợ loại “Thanh toán” kèm ảnh biên lai chuyển khoản.",
        ],
      },
      {
        id: "tien-coc",
        q: "Tiền đặt cọc được xử lý như thế nào?",
        a: [
          "Khi thuê kho, bạn đóng một khoản đặt cọc. Khi trả kho, tiền cọc được hoàn lại sau khi trừ các khoản phát sinh (nếu có) theo kết quả kiểm tra kho.",
        ],
      },
      {
        id: "xem-hoa-don",
        q: "Xem hóa đơn và lịch sử thanh toán ở đâu?",
        a: ["Mở “Hóa đơn & thanh toán” trong menu tài khoản để xem hóa đơn chưa thanh toán và lịch sử các lần thanh toán."],
      },
    ],
  },
  {
    id: "nhan-kho",
    icon: "key",
    title: "Nhận kho & bàn giao",
    summary: "Thủ tục nhận kho, giấy tờ và biên bản bàn giao",
    faqs: [
      {
        id: "thu-tuc",
        q: "Thủ tục nhận kho gồm những gì?",
        a: [
          "Đến cơ sở GoBox theo ngày đã chọn, mang theo CCCD và mở mã QR nhận kho trong tài khoản của bạn.",
          "Nhân viên cơ sở kiểm tra thông tin đặt kho, phân ô kho cho bạn và bàn giao kho cùng mã truy cập.",
        ],
      },
      {
        id: "bien-ban",
        q: "Xem biên bản bàn giao ở đâu?",
        a: ["Biên bản bàn giao được lưu trong chi tiết hợp đồng thuê tại “Kho của tôi”."],
      },
      {
        id: "gio-hoat-dong",
        q: "Giờ hoạt động của cơ sở GoBox?",
        a: ["Các cơ sở GoBox mở cửa 07:00 – 21:00 mỗi ngày. Địa chỉ từng cơ sở xem tại mục “Hệ thống kho” trên trang chủ."],
      },
    ],
  },
  {
    id: "ma-pin",
    icon: "pin",
    title: "Mã PIN & ra vào kho",
    summary: "Mã PIN, đổi mã, người được ủy quyền, lịch sử ra vào",
    faqs: [
      {
        id: "xem-pin",
        q: "Xem và đổi mã PIN mở kho ở đâu?",
        a: ["Vào “Mã PIN mở kho” trong tài khoản để xem mã PIN của từng kho đang thuê và đổi mã khi cần."],
      },
      {
        id: "nguoi-uy-quyen",
        q: "Người thân có thể ra vào kho của tôi không?",
        a: ["Có. Bạn có thể thêm người được ủy quyền ra vào kho trong phần quản lý kho đang thuê, và thu hồi quyền bất cứ lúc nào."],
      },
      {
        id: "pin-bi-khoa",
        q: "Tại sao mã PIN của tôi bị tạm khóa?",
        a: [
          "Mã PIN bị tạm khóa khi hợp đồng quá hạn thanh toán. Thanh toán hoặc gia hạn hợp đồng để mở lại quyền ra vào kho.",
          "Nếu bạn đã thanh toán mà PIN vẫn bị khóa, hãy gửi yêu cầu loại “Mã PIN / Bàn phím số” và chọn mức ưu tiên “Khẩn cấp”.",
        ],
      },
      {
        id: "lich-su",
        q: "Tôi có xem được lịch sử ra vào kho không?",
        a: ["Có. Lịch sử mở kho được hiển thị cùng trang “Mã PIN mở kho”."],
      },
    ],
  },
  {
    id: "gia-han",
    icon: "event_repeat",
    title: "Gia hạn & trả kho",
    summary: "Gia hạn hợp đồng, quá hạn, trả kho và hoàn cọc",
    faqs: [
      {
        id: "gia-han",
        q: "Gia hạn hợp đồng thuê kho như thế nào?",
        a: ["Vào “Kho của tôi”, chọn hợp đồng sắp hết hạn và chọn gia hạn. Thanh toán hóa đơn gia hạn để hoàn tất."],
      },
      {
        id: "qua-han",
        q: "Điều gì xảy ra nếu tôi quá hạn thanh toán?",
        a: [
          "Hệ thống hiển thị cảnh báo quá hạn và tạm khóa mã PIN mở kho. Hợp đồng quá hạn kéo dài sẽ được xử lý theo quy định của GoBox — hãy thanh toán hoặc liên hệ sớm để tránh phát sinh.",
        ],
      },
      {
        id: "tra-kho",
        q: "Tôi muốn trả kho?",
        a: [
          "Gửi yêu cầu trả kho trong “Kho của tôi” và chọn ngày trả. Nhân viên sẽ kiểm tra tình trạng kho khi bạn trả, sau đó quyết toán tiền cọc.",
        ],
      },
      {
        id: "hoan-coc",
        q: "Tôi nhận lại tiền cọc bằng cách nào?",
        a: ["Sau khi kiểm tra trả kho, bạn cung cấp thông tin tài khoản ngân hàng trong tài khoản GoBox để nhận khoản hoàn cọc."],
      },
    ],
  },
  {
    id: "chuyen-kho",
    icon: "swap_horiz",
    title: "Đổi / chuyển kho",
    summary: "Đổi sang kho khác kích thước hoặc cơ sở khác",
    faqs: [
      {
        id: "yeu-cau-chuyen",
        q: "Tôi muốn đổi sang kho khác?",
        a: [
          "Trong “Kho của tôi”, chọn hợp đồng và gửi yêu cầu chuyển kho. Hệ thống cho bạn xem trước phần chênh lệch trước khi gửi.",
          "Yêu cầu được quản lý cơ sở xem xét. Bạn có thể đổi lịch hoặc hủy yêu cầu khi yêu cầu chưa hoàn tất.",
        ],
      },
    ],
  },
  {
    id: "su-co",
    icon: "support_agent",
    title: "Sự cố & yêu cầu hỗ trợ",
    summary: "Gửi yêu cầu, mức khẩn cấp và theo dõi xử lý",
    faqs: [
      {
        id: "gui-yeu-cau",
        q: "Gửi yêu cầu hỗ trợ như thế nào?",
        a: [
          "Đăng nhập và chọn “Gửi yêu cầu” ở góc phải trang hỗ trợ. Chọn ô kho, phân loại vấn đề, mức ưu tiên, mô tả chi tiết và đính kèm hình ảnh nếu có.",
        ],
      },
      {
        id: "khan-cap",
        q: "Khi nào nên chọn mức “Khẩn cấp”?",
        a: [
          "Chọn “Khẩn cấp” khi bạn không thể ra vào kho, nghi ngờ kho bị xâm nhập hoặc đồ đạc có nguy cơ hư hỏng. Với trường hợp gấp, hãy gọi thêm hotline để được xử lý nhanh nhất.",
        ],
      },
      {
        id: "theo-doi",
        q: "Theo dõi yêu cầu đã gửi ở đâu?",
        a: [
          "Danh sách yêu cầu nằm ngay trên trang “Gửi yêu cầu”, chia theo trạng thái: đang chờ, đã phân công và đã giải quyết. Khi yêu cầu được giải quyết, bạn có thể xác nhận và đánh giá.",
        ],
      },
      {
        id: "do-hu-hong",
        q: "Đồ đạc của tôi bị hư hỏng thì làm gì?",
        a: [
          "Gửi yêu cầu hỗ trợ kèm hình ảnh hiện trạng càng sớm càng tốt. GoBox sẽ kiểm tra và phản hồi theo quy định hiện hành.",
        ],
      },
    ],
  },
];

// Questions shown on the help-centre front page.
export const POPULAR = [
  ["tai-khoan", "dang-ky"],
  ["dat-kho", "cach-dat"],
  ["thanh-toan", "phuong-thuc"],
  ["nhan-kho", "thu-tuc"],
  ["ma-pin", "pin-bi-khoa"],
  ["gia-han", "tra-kho"],
];

export function findFaq(topicId, faqId) {
  const topic = HELP_TOPICS.find((t) => t.id === topicId);
  return { topic, faq: topic?.faqs.find((f) => f.id === faqId) };
}

const fold = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();

// Accent-insensitive search over questions and answers.
export function searchHelp(query, translate = (text) => text) {
  const words = fold(query).split(/\s+/).filter((w) => w.length > 1);
  if (!words.length) return [];
  const results = [];
  for (const topic of HELP_TOPICS) {
    for (const faq of topic.faqs) {
      const q = fold(translate(faq.q)), a = fold(faq.a.map(translate).join(" "));
      let score = 0;
      for (const w of words) { if (q.includes(w)) score += 3; else if (a.includes(w)) score += 1; else { score = -1; break; } }
      if (score > 0) results.push({ topic, faq, score });
    }
  }
  return results.sort((x, y) => y.score - x.score).slice(0, 8);
}
