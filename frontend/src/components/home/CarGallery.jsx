const previews = [
  {
    title: 'The silhouette',
    detail: 'A view worth taking the long way for.',
    image: 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=900&q=85',
    alt: 'Sculpted sports car exterior in warm light',
  },
  {
    title: 'Made for the drive',
    detail: 'Thoughtful comfort in every detail.',
    image: 'https://images.unsplash.com/photo-1507136566006-cfc505b114fc?auto=format&fit=crop&w=900&q=85',
    alt: 'Premium leather car interior and steering wheel',
  },
  {
    title: 'Every detail',
    detail: 'The cockpit is all yours.',
    image: 'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=900&q=85',
    alt: 'Modern sports car dashboard and center console',
  },
]

export default function CarGallery() {
  return (
    <div className="car-gallery" id="fleet" aria-label="Explore the EasyRide fleet">
      {previews.map((preview, index) => (
        <a className="preview-card" href="/cars" key={preview.title}>
          <img src={preview.image} alt={preview.alt} loading="lazy" />
          <span className="preview-shade" />
          <span className="preview-index">0{index + 1}</span>
          <span className="preview-label">{preview.title}</span>
        </a>
      ))}
    </div>
  )
}
