import furniture from "../assets/storage-items/furniture.jpg";
import luggage from "../assets/storage-items/luggage.jpg";
import documents from "../assets/storage-items/documents.jpg";
import clothing from "../assets/storage-items/clothing.jpg";
import bicycle from "../assets/storage-items/bicycle.jpg";
import inventory from "../assets/storage-items/inventory.jpg";

const items = [
  [furniture, "Nội thất & đồ gia dụng", "Furniture & household items"],
  [luggage, "Hành lý & đồ cá nhân", "Luggage & personal belongings"],
  [documents, "Sách & hồ sơ", "Books & documents"],
  [clothing, "Quần áo theo mùa", "Seasonal clothing"],
  [bicycle, "Đồ thể thao & sở thích", "Sports & hobby equipment"],
  [inventory, "Hàng hóa kinh doanh", "Business inventory"],
];

export default function HomeStorageIdeas({ label }) {
  return (
    <section id="storage-ideas" className="g5-storage-ideas" aria-labelledby="storage-ideas-title">
      <div className="g5-storage-ideas-heading">
        <div>
          <h2 id="storage-ideas-title" className="g5-section-title">{label("Tôi có thể lưu trữ những vật dụng gì?", "What can I store?")}</h2>
          <p className="g5-storage-ideas-intro">{label(
            "Thêm chỗ cho cuộc sống của bạn. Từ đồ dùng cá nhân, nội thất đến hồ sơ và hàng hóa, GoBox giúp bạn tìm không gian lưu trữ phù hợp với từng nhu cầu.",
            "Make room for your life. From personal belongings and furniture to documents and inventory, GoBox helps you find storage that fits your needs."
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
