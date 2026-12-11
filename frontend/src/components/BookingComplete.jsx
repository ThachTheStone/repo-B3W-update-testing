import { useCustomerText } from "../hooks/useCustomerText";
import { Check, Phone, Mail } from "lucide-react";
import { Link } from "react-router-dom";

export default function BookingComplete({ draft }) {
  const { tx } = useCustomerText();
  return <div className="booking-complete"><p className="quote-demo">{tx("Bản xem thử frontend — chưa gửi yêu cầu, email hoặc thực hiện thanh toán.")}</p><section className="booking-panel"><div className="complete-lead"><span className="complete-check"><Check size={30} /></span><div><h2>{tx("Yêu cầu đặt chỗ đã sẵn sàng")}</h2><p>{tx("Bạn đã hoàn tất các bước đặt kho trong bản xem thử.")}</p></div></div><div className="complete-notice"><Phone /><div><h3>{tx("Chúng tôi sẽ liên hệ sớm")}</h3><p>{tx("Sau khi yêu cầu được gửi chính thức, GoBox sẽ liên hệ để xác nhận lịch gửi và các chi tiết.")}</p></div></div><div className="complete-notice email"><Mail /><div><h3>{tx("Kiểm tra email của bạn")}</h3><p>{tx("Bản tóm tắt sẽ được gửi tới")} <strong>{draft.email}</strong> {tx("khi hệ thống tiếp nhận đơn chính thức.")}</p></div></div></section><section className="booking-panel complete-support">{tx("Cần hỗ trợ?")} <a href="mailto:hotrogobox@gmail.com">hotrogobox@gmail.com</a> · <a href="https://zalo.me/0945419867" target="_blank" rel="noreferrer">Zalo</a> · <a href="tel:0945419867">0945 419 867</a></section><Link className="complete-home" to="/customer/dashboard">{tx("Về trang chủ →")}</Link></div>;
}
