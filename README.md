# Screen Ruler

Thước kẻ nằm trên màn hình để đo và dóng thẳng hàng. Một mã nguồn chạy được trên cả **macOS** và **Windows** (làm bằng Electron).
Lấy ý tưởng từ [ARulerForWindows](https://github.com/roblatour/ARulerForWindows).

## Tính năng

- Chế độ **thước kẻ** hoặc **dải hướng dẫn đọc** (dải giúp dõi theo từng dòng chữ). Bấm `G` để đổi.
- **Ngang / dọc** (`V` hoặc `Space`). Kéo để di chuyển, kéo mép cuối để đổi độ dài. Phím mũi tên dịch từng 1 px.
- **Đơn vị**: px, cm, mm, inch, point, pica, % (`U`). Có thể đếm **pixel vật lý** trên màn Retina/HiDPI (`X`).
- **Nhấp chuột** lên thước để đặt vạch đo màu đỏ. Từ hai vạch trở lên sẽ hiện khoảng cách giữa chúng. Nhấp lại vào vạch để xoá. `C` xoá hết.
- **Theo dõi chuột**: vạch xanh chạy theo con trỏ, hiện vị trí và khoảng cách (Δ) tới vạch đo gần nhất vừa đặt (`M`).
- Đường dóng **trung điểm** (`2`), **chia ba** (`3`), **tỉ lệ vàng** (`P`).
- **Đánh số ngược** (`R`), vạch chia ở cạnh trên, dưới hoặc cả hai (`E`), hiện tổng độ dài (`L`).
- 5 giao diện và màu tuỳ chỉnh: vân gỗ, thép, nhựa trong suốt, vàng công trường, tối (`S`).
- Độ trong suốt (`+`/`-`), luôn nằm trên cùng (`T`), khoá vị trí (`K`).
- **Xuyên chuột** (`Ctrl/⌘+Alt+T`, dùng được ở mọi nơi): nhấp xuyên qua thước. Tiện khi dùng dải đọc.
- Ẩn/hiện thước từ bất kỳ đâu: `Ctrl/⌘+Alt+R`. Có biểu tượng ở khay hệ thống / thanh menu.
- **Hiệu chỉnh cm/inch** riêng cho từng màn hình: canh theo thẻ ngân hàng/CCCD (85,6 mm) hoặc nhập kích thước đường chéo.
- Ghi nhớ mọi cài đặt và vị trí thước.

Nhấp chuột phải lên thước để mở menu đầy đủ. Bấm `H`/`F1`/`Ctrl/⌘+,` để mở Cài đặt và bảng phím tắt.

## Chạy khi phát triển

```bash
npm install
npm start
```

## Đóng gói bộ cài

```bash
npm run dist:mac   # dist/Screen Ruler-1.0.0-universal.dmg (Intel + Apple Silicon)
npm run dist:win   # dist/Screen Ruler Setup 1.0.0.exe + bản portable .exe
```

Có thể build bản Windows ngay trên máy Mac. Workflow GitHub Actions (`.github/workflows/build.yml`) sẽ build cả hai khi bạn push tag `v*`.

> **Lưu ý macOS:** ứng dụng chưa được ký bằng Apple Developer ID. Lần đầu mở, hãy **chuột phải → Open**.
> Hoặc chạy: `xattr -dr com.apple.quarantine "/Applications/Screen Ruler.app"`.
> **Windows:** SmartScreen có thể cảnh báo. Bấm *More info → Run anyway*.

## Về đo cm/inch

Hệ điều hành không báo kích thước vật lý thật của màn hình một cách đáng tin cậy. Vì vậy cm/inch chỉ chính xác sau khi **hiệu chỉnh** (Cài đặt → Hiệu chỉnh). Mặc định là 127 PPI cho màn hình tích hợp của Mac và 96 PPI cho các màn hình khác.
