# Tư liệu cho bản xem local của section Nguồn gốc

Video và đồ họa lấy từ mục “The Journey of Coffee” trên [Delta Cafés](https://deltacafes.com/en). Cần xác nhận quyền sử dụng các tư liệu của Delta trước khi phát hành công khai.

- [Video desktop](https://burospaces1.fra1.cdn.digitaloceanspaces.com/delta/2026-03-17T12-24-57.271Z-ciclo.mp4) được lưu thành `harvest.mp4`. Khung hình đầu dùng làm `poster.webp`.
- [Video mobile](https://burospaces1.fra1.cdn.digitaloceanspaces.com/delta/2026-05-28T14-22-31.599Z-ciclo-mobile.mp4) được lưu thành `harvest-mobile.mp4`.
- [Đồ họa bốn chặng](https://cdn.sanity.io/files/pcdkofnf/production/2edabc205298ab2f529dc93d8e78b56c7b6fd429.riv) dùng artboard 3400 × 1280 và `State Machine 1`. Khung hình sau hiệu ứng mở đầu dùng làm `cycle.webp` khi giảm chuyển động.
- `cycle.bundle.js` đóng gói [@rive-app/canvas-lite 2.60.0](https://www.npmjs.com/package/@rive-app/canvas-lite/v/2.60.0) cùng `rive.wasm` và file Rive ở trên để mở được cả qua `file://`. Giấy phép [MIT](RIVE-LICENSE.txt) áp dụng cho trình phát Rive. Mã điều khiển riêng của trang ở `../../journey.js`.
