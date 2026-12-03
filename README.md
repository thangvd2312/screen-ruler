# Screen Ruler

Thước kẻ nằm trên màn hình để đo và dóng thẳng hàng. Một mã nguồn chạy được trên cả **macOS** và **Windows** (làm bằng Electron).
Lấy ý tưởng từ [ARulerForWindows](https://github.com/roblatour/ARulerForWindows).

## ⬇️ Tải về

| Hệ điều hành | Tải về | Ghi chú |
|---|---|---|
| **macOS** (Intel và Apple Silicon) | [**ScreenRuler-mac.dmg**](https://github.com/thangvd2312/screen-ruler/releases/latest/download/ScreenRuler-mac.dmg) | Mở file, kéo vào Applications |
| **Windows** (bộ cài) | [**ScreenRuler-Setup-win.exe**](https://github.com/thangvd2312/screen-ruler/releases/latest/download/ScreenRuler-Setup-win.exe) | Cài như phần mềm bình thường |
| **Windows** (không cần cài) | [**ScreenRuler-portable-win.exe**](https://github.com/thangvd2312/screen-ruler/releases/latest/download/ScreenRuler-portable-win.exe) | Bấm đúp là chạy |

Các link trên luôn tải **phiên bản mới nhất**. Xem tất cả phiên bản tại trang [Releases](https://github.com/thangvd2312/screen-ruler/releases).

> **Mở lần đầu:**
> - **macOS:** chuột phải vào ứng dụng → **Open** → **Open** (ứng dụng chưa được ký Apple Developer ID).
> - **Windows:** nếu SmartScreen cảnh báo, bấm **More info** → **Run anyway**.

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
npm run dist:mac   # dist/ScreenRuler-mac.dmg + .zip (Intel + Apple Silicon)
npm run dist:win   # dist/ScreenRuler-Setup-win.exe + ScreenRuler-portable-win.exe
```

Có thể build bản Windows ngay trên máy Mac.

**Ra phiên bản mới:** sửa `version` trong `package.json`, commit, rồi đẩy tag:

```bash
git tag v1.0.1 && git push origin main v1.0.1
```

GitHub Actions sẽ tự build bản macOS và Windows rồi đính kèm vào Release của tag đó. Các link tải ở đầu trang sẽ tự trỏ sang bản mới.

> Nếu macOS báo ứng dụng bị hỏng hoặc không mở được, chạy: `xattr -dr com.apple.quarantine "/Applications/Screen Ruler.app"`.

## Về đo cm/inch

Hệ điều hành không báo kích thước vật lý thật của màn hình một cách đáng tin cậy. Vì vậy cm/inch chỉ chính xác sau khi **hiệu chỉnh** (Cài đặt → Hiệu chỉnh). Mặc định là 127 PPI cho màn hình tích hợp của Mac và 96 PPI cho các màn hình khác.
