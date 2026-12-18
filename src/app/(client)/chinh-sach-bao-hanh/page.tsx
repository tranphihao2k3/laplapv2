import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { env } from "@/lib/env";
import { getStoreInfoForRequest } from "@/lib/request-shop";
import { PolicyPage, type PolicySection } from "@/components/shared/policy-page";

const SITE = env.NEXT_PUBLIC_APP_URL;

export async function generateMetadata(): Promise<Metadata> {
  const store = await getStoreInfoForRequest();
  return {
    title: `Chính sách bảo hành – ${store.name}`,
    description: `Chính sách bảo hành tại ${store.name}: bao test 07 ngày, thời hạn BH máy mới/máy cũ, điều kiện, trường hợp từ chối và quy trình tiếp nhận.`,
    alternates: { canonical: `${SITE}/chinh-sach-bao-hanh` },
  };
}

function buildSections(storeName: string): PolicySection[] {
  return [
    {
      id: "bao-test",
      title: "1. Chính sách bao test (07 ngày đầu)",
      content: (
        <>
          <ul>
            <li>Hỗ trợ bao test trong 07 ngày đầu tiên kể từ ngày mua hàng.</li>
            <li>
              Nếu sản phẩm phát sinh lỗi phần cứng do máy hoặc lỗi kỹ thuật từ nhà sản xuất, quý
              khách sẽ được hỗ trợ đổi sang máy khác tương đương (hoặc đổi sang mẫu khác có bù
              trừ chênh lệch theo thỏa thuận).
            </li>
          </ul>
        </>
      ),
    },
    {
      id: "thoi-han",
      title: "2. Thời hạn bảo hành chi tiết",
      content: (
        <>
          <h3>Đối với máy mới (Gói bảo hành 12 tháng)</h3>
          <ul>
            <li>Thân máy &amp; phần cứng chính: 12 tháng.</li>
            <li>Pin và sạc đi kèm: 06 tháng.</li>
          </ul>
          <h3>Đối với máy cũ (Gói bảo hành 03 tháng hoặc 06 tháng)</h3>
          <ul>
            <li>
              Nguồn / Mainboard: Bảo hành 03 tháng hoặc 06 tháng (tùy theo gói bảo hành ghi trên
              phiếu).
            </li>
            <li>
              Các linh kiện khác (bàn phím, loa, camera, touchpad, card Wi-Fi...): 03 tháng.
            </li>
            <li>
              Pin và sạc đi kèm: 01 tháng (áp dụng chung cho cả máy cũ bảo hành 03 tháng và 06
              tháng).
            </li>
          </ul>
        </>
      ),
    },
    {
      id: "dieu-kien",
      title: "3. Điều kiện bảo hành hợp lệ",
      content: (
        <>
          <p>
            Để được hưởng chính sách bảo hành, sản phẩm cần đáp ứng đầy đủ các điều kiện sau:
          </p>
          <ul>
            <li>
              Sản phẩm còn trong thời hạn bảo hành được ghi trên phiếu bảo hành hoặc hệ thống cửa
              hàng.
            </li>
            <li>
              Còn nguyên tem bảo hành của <strong>{storeName}</strong> hoặc của nhà phân phối
              chính thức tại Việt Nam; phiếu bảo hành không bị rách, tẩy xóa hay sửa đổi.
            </li>
            <li>
              Sản phẩm không có dấu hiệu bị tự ý tháo mở, sửa chữa hoặc can thiệp phần cứng trái
              phép.
            </li>
            <li>
              Sản phẩm gặp lỗi kỹ thuật phần cứng phát sinh từ bản thân máy hoặc nhà sản xuất.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: "tu-choi",
      title: "4. Các trường hợp từ chối bảo hành",
      content: (
        <>
          <p>
            <strong>{storeName}</strong> có quyền từ chối bảo hành đối với các sản phẩm thuộc một
            trong các trường hợp sau:
          </p>
          <h3>Hết hạn &amp; Tem/Phiếu không hợp lệ</h3>
          <p>
            Hết thời hạn bảo hành; mất tem, tem bị rách, hoặc phiếu và tem bảo hành bị tẩy xóa,
            sửa đổi không còn nguyên vẹn.
          </p>
          <h3>Hư hỏng do tác nhân con người</h3>
          <p>
            Máy bị rơi vỡ, móp méo, va đập, rạn nứt, cong vênh, tróc mạch, rỉ sét, bị đổ
            nước/chất lỏng hoặc không còn nguyên trạng thái ban đầu.
          </p>
          <h3>Hư hỏng do môi trường &amp; nguồn điện</h3>
          <p>
            Máy bị ẩm mốc, chập điện, cháy nổ linh kiện do dùng sai nguồn điện hoặc nguồn điện
            không ổn định; lỗi do côn trùng hoặc động vật xâm nhập gây hỏng hóc.
          </p>
          <h3>Sử dụng và can thiệp sai cách</h3>
          <p>
            Sử dụng không đúng theo hướng dẫn; tự ý tháo lắp, chỉnh sửa và bảo trì gây ra hỏng
            hóc.
          </p>
          <h3>Phần mềm &amp; Dữ liệu</h3>
          <p>
            Không bảo hành các lỗi phần mềm cài đặt theo máy. Cửa hàng không chịu trách nhiệm đối
            với mọi mất mát về dữ liệu khi bảo hành ổ cứng và các thiết bị lưu trữ (quý khách vui
            lòng tự sao lưu dữ liệu trước khi gửi máy).
          </p>
          <h3>Quy định riêng về Pin &amp; Màn hình</h3>
          <ul>
            <li>Không bảo hành pin khi thời lượng sử dụng thực tế vẫn còn trên 01 giờ.</li>
            <li>Không bảo hành màn hình có số điểm chết hoặc đốm phản quang dưới 05 điểm.</li>
            <li>Không bảo hành màn hình cảm ứng.</li>
          </ul>
        </>
      ),
    },
    {
      id: "hinh-thuc",
      title: "5. Hình thức bảo hành",
      content: (
        <>
          <p>
            Tùy theo tình trạng sản phẩm và quy định hiện hành, <strong>{storeName}</strong> sẽ
            áp dụng các hình thức sau:
          </p>
          <ul>
            <li>
              <strong>Sửa chữa / Thay thế miễn phí:</strong> Khắc phục lỗi hoặc thay thế linh kiện
              hỏng bằng linh kiện chính hãng/tương đương.
            </li>
            <li>
              <strong>Đổi sản phẩm khác:</strong> Áp dụng cho các sản phẩm gặp lỗi phần cứng trong
              07 ngày bao test đầu tiên hoặc lỗi nặng không thể sửa chữa.
            </li>
            <li>
              <strong>Đổi sản phẩm tương đương:</strong> Nếu mẫu máy cũ đã hết hàng hoặc ngừng sản
              xuất, cửa hàng sẽ hỗ trợ đổi sang mẫu tương đương hoặc cao hơn (có thỏa thuận bù
              phí chênh lệch).
            </li>
          </ul>
        </>
      ),
    },
    {
      id: "quy-trinh",
      title: "6. Quy trình tiếp nhận & Thời gian xử lý",
      content: (
        <>
          <ul>
            <li>
              Quý khách vui lòng mang sản phẩm đến trực tiếp cửa hàng hoặc gửi qua các đơn vị
              chuyển phát nhanh kèm theo phiếu bảo hành / số điện thoại mua hàng để bộ phận kỹ
              thuật kiểm tra và xử lý.
            </li>
            <li>Thời gian xử lý bảo hành trung bình: Từ 03 – 10 ngày làm việc.</li>
          </ul>
        </>
      ),
    },
  ];
}

export default async function BaoHanhPage() {
  const store = await getStoreInfoForRequest();
  return (
    <PolicyPage
      title={`Chính sách bảo hành – ${store.name}`}
      description={`Bao test 07 ngày, thời hạn bảo hành máy mới/máy cũ, điều kiện hợp lệ và quy trình tiếp nhận tại ${store.name}.`}
      updatedAt="18/12/2026"
      icon={<ShieldCheck className="h-7 w-7" />}
      sections={buildSections(store.name)}
    />
  );
}
