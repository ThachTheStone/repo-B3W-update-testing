import furniture from "../assets/storage-items/furniture.jpg";
import luggage from "../assets/storage-items/luggage.jpg";
import documents from "../assets/storage-items/documents.jpg";
import clothing from "../assets/storage-items/clothing.jpg";
import bicycle from "../assets/storage-items/bicycle.jpg";
import inventory from "../assets/storage-items/inventory.jpg";

const items = [
  [furniture, "Nội thất & đồ gia dụng", "Furniture & household items"],
  [luggage, "Hành lý & đồ cá nhân", "Luggage & personal belongings"],
  [documents, "Hồ sơ & tài liệu", "Files & documents"],
  [clothing, "Trang phục theo mùa", "Seasonal clothing"],
  [bicycle, "Thiết bị thể thao & giải trí", "Sports & leisure equipment"],
  [inventory, "Hàng tồn kho doanh nghiệp", "Business stock"],
];

export default function HomeStorageIdeas({ label }) {
  return (
    <section id="storage-ideas" className="g5-storage-ideas" aria-labelledby="storage-ideas-title">
      <div className="g5-storage-ideas-heading">
        <div>
          <h2 id="storage-ideas-title" className="g5-section-title">{label("Giải pháp lưu trữ", "Storage solutions")}</h2>
          <p className="g5-storage-ideas-intro">{label(
            "Giải phóng không gian sống và làm việc. GoBox phù hợp cho đồ dùng cá nhân, nội thất, hồ sơ và hàng hóa kinh doanh, với quy mô ô kho linh hoạt theo từng nhu cầu.",
            "Free up space at home and at work. GoBox suits personal belongings, furniture, documents and business stock, with unit sizes for every need."
          )}</p>
        </div>
      </div>
      <div id="storage-ideas-gallery" className="g5-storage-marquee" aria-label={label("Các nhóm vật dụng có thể lưu trữ", "Storage item categories")}>
        <div className="g5-storage-track">
          {[0, 1].map((copy) => (
            <ul className="g5-storage-group" key={copy} aria-hidden={copy === 1 ? true : undefined}>
              {items.map(([image, vi, en]) => (
                <li className="g5-storage-item" key={image}>
                  <div className="g5-storage-photo">
                    <img src={image} alt="" width="800" height="560" loading="lazy" draggable="false" />
                  </div>
                  <h3>{label(vi, en)}</h3>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
}
