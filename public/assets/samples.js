const question = (prompt, options, answerIndex, explanation, vi) => ({ prompt, options, answerIndex, explanation, vi });

export const samples = [
  {
    id: 'mau-sql', icon: 'code', subject: 'CƠ SỞ DỮ LIỆU', title: 'SQL thực hành',
    sourceLanguage: 'vi',
    description: 'Ôn các dạng lọc, gom nhóm và truy vấn con.',
    questions: [
      question('Muốn lọc các nhóm có ít nhất 3 dòng, em dùng điều kiện nào?',
        ['WHERE COUNT(*) >= 3', 'HAVING COUNT(*) >= 3', 'ORDER BY COUNT(*) >= 3', 'SELECT COUNT(*) >= 3'], 1,
        'HAVING lọc sau khi gom nhóm. WHERE lọc các dòng trước khi gom nhóm.'),
      question('COUNT(MaSP) tính gì khi cột MaSP có giá trị NULL?',
        ['Toàn bộ số dòng', 'Số giá trị phân biệt kể cả NULL', 'Số dòng có MaSP khác NULL', 'Số dòng có MaSP bằng NULL'], 2,
        'COUNT(cột) bỏ qua NULL. COUNT(*) đếm toàn bộ dòng.'),
      question('Trong SQL Server, A EXCEPT B trả về tập kết quả nào?',
        ['Các dòng phân biệt thuộc A và vắng mặt trong B', 'Các dòng chung của A và B', 'Tất cả dòng trong A và B', 'Các dòng chỉ thuộc B'], 0,
        'EXCEPT lấy hiệu tập hợp. Kết quả mặc định loại dòng trùng.'),
      question('Muốn giữ nhà cung cấp kể cả khi họ chưa có bản ghi cung cấp, phép JOIN nào phù hợp?',
        ['INNER JOIN', 'CROSS JOIN', 'RIGHT JOIN với CUNGCAP bên phải', 'LEFT JOIN với NHA_CC bên trái'], 3,
        'LEFT JOIN giữ mọi dòng của bảng bên trái và điền NULL vào các cột bên phải khi vắng dòng khớp.'),
      question('Mệnh đề nào kiểm tra truy vấn con trả về ít nhất một dòng?',
        ['NOT EXISTS', 'EXISTS', 'ORDER BY', 'GROUP BY'], 1,
        'EXISTS trả về đúng khi truy vấn con tìm được ít nhất một dòng.')
    ]
  },
  {
    id: 'mau-fr', icon: 'type', subject: 'TIẾNG PHÁP', title: 'Ngữ pháp tiếng Pháp',
    sourceLanguage: 'fr',
    description: 'Luyện thì, đại từ và cách đặt câu.',
    questions: [
      question('Chọn cách chia đúng: Hier, nous ___ au cinéma.',
        ['sommes allés', 'avons allé', 'allons', 'allions demain'], 0,
        'Aller dùng trợ động từ être trong passé composé. Với nous, phân từ ở đây là allés.',
        { prompt: 'Chọn cách chia đúng. Hôm qua, chúng tôi ___ đến rạp chiếu phim.',
          options: ['đã đi (với être)', 'đã đi (với avoir)', 'đi / đang đi', 'đi (thì quá khứ chưa hoàn thành) vào ngày mai'] }),
      question('Thay « à Marie » bằng đại từ: Je parle à Marie.',
        ['Je la parle.', 'Je parle lui.', 'Je lui parle.', 'Je les parle.'], 2,
        'Parler à quelqu’un đi với bổ ngữ gián tiếp. Đại từ lui đứng trước động từ chia.',
        { prompt: 'Thay « với Marie » bằng đại từ. Tôi nói chuyện với Marie.',
          options: ['Tôi nói với cô ấy (dùng la).', 'Tôi nói với cô ấy (lui đặt sau động từ).', 'Tôi nói với cô ấy (lui đặt trước động từ).', 'Tôi nói với họ (dùng les).'] }),
      question('Chọn câu phủ định đúng của « J’aime le café ». ',
        ['Je ne pas aime le café.', 'Je n’aime pas le café.', 'Je pas aime le café.', 'Je n’aime le café pas.'], 1,
        'Ne và pas bao quanh động từ chia. Ne rút thành n’ trước nguyên âm.',
        { prompt: 'Chọn dạng phủ định của « Tôi thích cà phê ».',
          options: ['Tôi không thích cà phê (đặt ne pas trước aime).', 'Tôi không thích cà phê (đặt n’ trước và pas sau aime).', 'Tôi không thích cà phê (chỉ đặt pas trước aime).', 'Tôi không thích cà phê (đặt n’ trước aime và pas cuối câu).'] }),
      question('Chọn đại từ quan hệ: C’est le livre ___ je lis.',
        ['qui', 'où', 'dont', 'que'], 3,
        'Que thay cho le livre, là bổ ngữ trực tiếp của động từ lis.',
        { prompt: 'Chọn đại từ quan hệ. Đây là cuốn sách ___ tôi đọc.',
          options: ['mà (qui)', 'nơi mà (où)', 'mà… của / về… (dont)', 'mà (que)'] }),
      question('Cụm nào diễn đạt tương lai gần?',
        ['Je vais étudier.', 'Je viens d’étudier.', 'J’ai étudié.', 'J’étudiais.'], 0,
        'Futur proche dùng aller ở hiện tại + động từ nguyên mẫu.',
        { prompt: 'Cụm nào diễn đạt tương lai gần?',
          options: ['Tôi sắp học.', 'Tôi vừa học xong.', 'Tôi đã học.', 'Tôi đang học vào thời điểm đó.'] })
    ]
  },
  {
    id: 'mau-kt', icon: 'chart', subject: 'KINH TẾ', title: 'Kinh tế đại cương',
    sourceLanguage: 'vi',
    description: 'Ôn cung cầu, chi phí biên và tiền tệ.',
    questions: [
      question('Giá của một hàng hóa tăng, các yếu tố khác giữ nguyên. Lượng cầu của hàng hóa đó thường thay đổi thế nào?',
        ['Tăng', 'Giảm', 'Giữ nguyên trong mọi trường hợp', 'Đường cầu dịch sang phải'], 1,
        'Giá của chính hàng hóa thay đổi làm ta di chuyển dọc đường cầu.'),
      question('Tại mức sản lượng tối thiểu hóa chi phí bình quân, quan hệ giữa MC và ATC là gì?',
        ['MC < ATC', 'MC bằng 0', 'MC = ATC', 'MC > ATC'], 2,
        'MC kéo ATC xuống khi MC < ATC và kéo ATC lên khi MC > ATC. Hai đường cắt nhau tại đáy ATC.'),
      question('Trong mô hình số nhân tiền đơn giản, tỷ lệ dự trữ bắt buộc 10% cho số nhân tiền bằng bao nhiêu?',
        ['0,1', '1', '5', '10'], 3,
        'Trong mô hình đơn giản, số nhân tiền bằng nghịch đảo tỷ lệ dự trữ, tức 1 chia 0,1.'),
      question('Khi thu nhập khả dụng tăng 100 và tiêu dùng tăng 80, khuynh hướng tiêu dùng cận biên bằng bao nhiêu?',
        ['0,8', '0,2', '1,25', '80'], 0,
        'Khuynh hướng tiêu dùng cận biên bằng mức tăng tiêu dùng chia cho mức tăng thu nhập khả dụng.'),
      question('Ở giá cân bằng, hai đại lượng nào bằng nhau?',
        ['Chi phí biên và chi phí cố định', 'Lượng cung và lượng cầu', 'Lợi nhuận và doanh thu', 'Độ co giãn cung và cầu'], 1,
        'Giá cân bằng là mức giá tại đó lượng người mua muốn mua bằng lượng người bán muốn bán.')
    ]
  }
];
