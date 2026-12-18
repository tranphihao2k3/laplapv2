import type { Metadata } from "next";
import { RefreshCw } from "lucide-react";
import { env } from "@/lib/env";
import { getStoreInfoForRequest } from "@/lib/request-shop";
import { PolicyPage, type PolicySection } from "@/components/shared/policy-page";

const SITE = env.NEXT_PUBLIC_APP_URL;

export async function generateMetadata(): Promise<Metadata> {
  const store = await getStoreInfoForRequest();
  return {
    title: "Chính sách đổi trả",
    description: `Chính sách đổi trả tại ${store.name}: đổi trong 07 ngày đầu; sau 07 ngày thu lại theo % tình trạng máy với giá hỗ trợ.`,
    alternates: { canonical: `${SITE}/chinh-sach-doi-tra` },
  };
}

function buildSections(storeName: string): PolicySection[] {
  return [
    {
      id: "doi-7-ngay",
      title: "Đổi trong 07 ngày đầu",
      content: (
        <>
          <p>
            Áp dụng cho sản phẩm mua tại <strong>{storeName}</strong>. Khách hàng được đổi sản
            phẩm trong vòng <strong>07 ngày</strong> kể từ ngày mua nếu đáp ứng đồng thời các
            điều kiện:
          </p>
          <ul>
            <li>Sản phẩm còn nguyên vẹn, không trầy xước, không có dấu hiệu sử dụng ngoài kiểm tra.</li>
            <li>Đầy đủ hộp, phụ kiện, sách hướng dẫn, hoá đơn / phiếu bảo hành.</li>
            <li>Chưa cài đặt phần mềm, chưa kích hoạt bản quyền vĩnh viễn (vd Microsoft Office).</li>
            <li>
              Lý do đổi: không ưng ý màu sắc/kiểu dáng, không phù hợp nhu cầu, hoặc lỗi kỹ thuật
              phần cứng.
            </li>
          </ul>
          <p>
            <strong>Giá trị đổi:</strong> Sản phẩm mới có giá trị bằng hoặc cao hơn (bù chênh lệch
            nếu đổi lên mẫu khác). Trường hợp đổi sang sản phẩm giá thấp hơn, khách được hoàn lại
            phần chênh lệch (trừ phí vận chuyển nếu có).
          </p>
          <p>
            <strong>Sau 07 ngày:</strong> không áp dụng đổi mới / hoàn tiền theo giá mua. Cửa hàng
            hỗ trợ <strong>thu lại máy</strong> theo % tình trạng và giá hỗ trợ (mục tiếp theo).
          </p>
        </>
      ),
    },
    {
      id: "thu-lai-sau-7-ngay",
      title: "Sau 07 ngày: thu lại theo % tình trạng máy",
      content: (
        <>
          <p>
            Hết 07 ngày bao test, máy đã qua sử dụng nên không đổi mới 100%.{" "}
            <strong>{storeName}</strong> hỗ trợ thu lại máy với <strong>giá hỗ trợ</strong> tính
            theo % giá bán trên hoá đơn, tuỳ tình trạng thực tế do kỹ thuật viên kiểm tra tại
            cửa hàng.
          </p>
          <table>
            <thead>
              <tr>
                <th>Tình trạng máy</th>
                <th>Giá hỗ trợ thu lại (tham khảo)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Như mới, full hộp phụ kiện, không trầy</td>
                <td>80% – 90% giá mua</td>
              </tr>
              <tr>
                <td>Đẹp, dùng nhẹ, trầy rất ít</td>
                <td>70% – 80% giá mua</td>
              </tr>
              <tr>
                <td>Bình thường, có vết sử dụng</td>
                <td>50% – 70% giá mua</td>
              </tr>
              <tr>
                <td>Trầy xước nhiều, pin yếu, thiếu phụ kiện</td>
                <td>30% – 50% giá mua</td>
              </tr>
              <tr>
                <td>Lỗi phần cứng, vào nước, cong vênh, mất tem</td>
                <td>Định giá riêng hoặc từ chối thu</td>
              </tr>
            </tbody>
          </table>
          <h3>Quy trình thu lại</h3>
          <ol>
            <li>Mang máy + hoá đơn / phiếu BH đến cửa hàng để kỹ thuật kiểm tra.</li>
            <li>Nhận giá hỗ trợ theo tình trạng thực tế (có thể trừ thêm nếu thiếu phụ kiện).</li>
            <li>
              Khách đồng ý thì trừ thẳng vào máy mới (thu cũ đổi mới) hoặc nhận tiền thu mua.
            </li>
          </ol>
          <blockquote>
            % trên bảng chỉ mang tính tham khảo. Giá hỗ trợ chốt sau khi kiểm tra máy — cam kết
            báo giá công khai, không ép giá.
          </blockquote>
        </>
      ),
    },
    {
      id: "hoan-tien",
      title: "Hoàn tiền (trong 07 ngày)",
      content: (
        <>
          <p>
            Hoàn tiền chỉ áp dụng trong <strong>07 ngày đầu</strong> khi khách không muốn đổi
            sang sản phẩm khác và máy còn đủ điều kiện đổi:
          </p>
          <ol>
            <li>Yêu cầu hoàn tiền trong vòng 07 ngày kể từ ngày mua.</li>
            <li>Sản phẩm còn nguyên trạng như lúc giao (không trầy xước, không sử dụng).</li>
            <li>Đầy đủ hộp, phụ kiện, hoá đơn.</li>
            <li>
              Hoàn tiền trong vòng <strong>5 – 7 ngày làm việc</strong> qua cùng phương thức thanh
              toán ban đầu.
            </li>
          </ol>
          <h3>Phương thức hoàn tiền</h3>
          <table>
            <thead>
              <tr>
                <th>Phương thức thanh toán ban đầu</th>
                <th>Hình thức hoàn tiền</th>
                <th>Thời gian</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Tiền mặt</td>
                <td>Tiền mặt tại showroom</td>
                <td>Ngay khi hoàn tất</td>
              </tr>
              <tr>
                <td>Chuyển khoản ngân hàng</td>
                <td>Chuyển khoản cùng tài khoản</td>
                <td>3 – 5 ngày</td>
              </tr>
              <tr>
                <td>Quẹt thẻ (POS)</td>
                <td>Hoàn qua POS cùng thẻ</td>
                <td>5 – 7 ngày (tuỳ ngân hàng)</td>
              </tr>
              <tr>
                <td>Trả góp</td>
                <td>Tất toán hợp đồng với công ty tài chính</td>
                <td>5 – 7 ngày</td>
              </tr>
            </tbody>
          </table>
        </>
      ),
    },
    {
      id: "doi-loi",
      title: "Đổi trả do lỗi kỹ thuật",
      content: (
        <>
          <p>
            Nếu sản phẩm phát sinh lỗi kỹ thuật do nhà sản xuất trong vòng{" "}
            <strong>07 ngày</strong> đầu, khách hàng có quyền chọn một trong các phương án:
          </p>
          <ul>
            <li>
              <strong>Đổi máy tương đương</strong> (hoặc mẫu khác có bù trừ chênh lệch theo thỏa
              thuận).
            </li>
            <li>
              <strong>Hoàn tiền</strong> nếu máy còn đủ điều kiện đổi trong 07 ngày.
            </li>
            <li>
              <strong>Sửa chữa</strong> miễn phí theo{" "}
              <a href="/chinh-sach-bao-hanh">chính sách bảo hành</a>.
            </li>
          </ul>
          <p>
            Sau 07 ngày, lỗi kỹ thuật được xử lý theo chính sách bảo hành (sửa chữa / thay linh
            kiện), không đổi mới 100% trừ trường hợp lỗi nặng không sửa được theo thỏa thuận tại
            cửa hàng.
          </p>
        </>
      ),
    },
    {
      id: "phi",
      title: "Phí vận chuyển đổi trả",
      content: (
        <>
          <table>
            <thead>
              <tr>
                <th>Trường hợp</th>
                <th>Phí vận chuyển</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Lỗi kỹ thuật do nhà sản xuất (trong 07 ngày)</td>
                <td>Miễn phí 2 chiều</td>
              </tr>
              <tr>
                <td>Đổi trong 07 ngày do không ưng ý</td>
                <td>Khách chịu phí ship 1 chiều (nếu gửi từ xa)</td>
              </tr>
              <tr>
                <td>Thu lại sau 07 ngày / thu cũ đổi mới</td>
                <td>Miễn phí khi làm tại showroom</td>
              </tr>
              <tr>
                <td>Hoàn tiền (trong 07 ngày)</td>
                <td>Trừ phí vận chuyển ban đầu (nếu có)</td>
              </tr>
            </tbody>
          </table>
        </>
      ),
    },
  ];
}

export default async function DoiTraPage() {
  const store = await getStoreInfoForRequest();
  return (
    <PolicyPage
      title="Chính sách đổi trả"
      description={`Đổi trong 07 ngày đầu tại ${store.name}. Sau 07 ngày thu lại theo % tình trạng máy với giá hỗ trợ.`}
      updatedAt="18/12/2026"
      icon={<RefreshCw className="h-7 w-7" />}
      sections={buildSections(store.name)}
    />
  );
}
