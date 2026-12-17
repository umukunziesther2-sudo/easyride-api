import { useState } from 'react'
import { ArrowLeft, ArrowUpRight, Fuel, Gauge, Luggage, Settings2, UsersRound } from 'lucide-react'
import { Button } from '../components/ui/Button.jsx'
import CarCard from '../components/cars/CarCard.jsx'
import CarInquiryModal from '../components/cars/CarInquiryModal.jsx'
import { useAppData } from '../context/AppDataContext.jsx'
import { formatPrice } from '../lib/formatters.js'

function Specification({ icon: Icon, label, value }) {
  return (
    <div className="detail-specification">
      <span className="detail-spec-icon"><Icon size={17} strokeWidth={1.6} /></span>
      <span><small>{label}</small><strong>{value}</strong></span>
    </div>
  )
}

function MissingCar() {
  return (
    <main className="car-detail-page page-frame">
      <a className="back-to-cars" href="/cars"><ArrowLeft size={15} /> Back to Find a Car</a>
      <div className="empty-detail-state"><h1>We couldn't find that car.</h1><p>It may have moved from the collection.</p><Button asChild><a href="/cars">Browse all cars <ArrowUpRight size={15} /></a></Button></div>
    </main>
  )
}

export default function CarDetailPage({ carId }) {
  const { inventory, settings, isLoading } = useAppData()
  const unit = settings.pricingUnit === 'trip' ? 'trip' : 'day'
  const car = inventory.find((savedCar) => savedCar.id === carId)
  const [activeImage, setActiveImage] = useState(0)
  const [inquiryOpen, setInquiryOpen] = useState(false)

  if (!car && isLoading) return <main className="car-detail-page page-frame"><p>Loading vehicle details...</p></main>
  if (!car) return <MissingCar />

  const relatedCars = inventory.filter((other) => other.id !== car.id && (other.category === car.category || other.bodyType === car.bodyType)).slice(0, 3)
  const fallbackRelated = relatedCars.length ? relatedCars : inventory.filter((other) => other.id !== car.id).slice(0, 3)

  return (
    <main className="car-detail-page">
      <div className="page-frame">
        <a className="back-to-cars" href="/cars"><ArrowLeft size={15} /> Back to Find a Car</a>

        <section className="car-detail-overview">
          <div className="detail-gallery">
            <div className="detail-main-image">
              {car.gallery?.[activeImage] && <img src={car.gallery[activeImage]} alt={`${car.name} — view ${activeImage + 1}`} />}
              <span className="detail-image-count">{car.gallery?.length ? `0${activeImage + 1} / 0${car.gallery.length}` : 'Image coming soon'}</span>
            </div>
            <div className="detail-thumbnails" aria-label={`${car.name} image gallery`}>
              {(car.gallery || []).map((image, index) => (
                <button
                  className={`detail-thumbnail${activeImage === index ? ' is-active' : ''}`}
                  type="button"
                  key={`${car.id}-image-${index}`}
                  onClick={() => setActiveImage(index)}
                  aria-label={`Show image ${index + 1} of ${car.name}`}
                  aria-pressed={activeImage === index}
                >
                  <img src={image} alt="" />
                </button>
              ))}
            </div>
          </div>

          <div className="car-detail-intro">
            <div className="detail-intro-topline"><span className="detail-category">{car.category} / {car.bodyType}</span><span className={`availability-badge detail-availability${car.available ? '' : ' is-unavailable'}`}><span className="availability-dot" />{car.available ? 'Available' : 'Currently booked'}</span></div>
            <p className="car-year">{car.year} <span>·</span> EasyRide collection</p>
            <h1>{car.name}</h1>
            <p className="detail-description">{car.description}</p>

            <div className="detail-price-block">
              <div><strong>{formatPrice(car.pricePerDay, settings.currency)}</strong><span> / {unit}</span></div>
              <p>{unit === 'day' ? '7 day estimate' : 'Trip rate'} <b>{formatPrice(unit === 'day' ? car.pricePerDay * 7 : car.pricePerDay, settings.currency)}</b></p>
            </div>

            <Button type="button" className="inquiry-button" disabled={!car.available} onClick={() => setInquiryOpen(true)}>
              {car.available ? 'Inquire About This Car' : 'Currently Unavailable'} <ArrowUpRight size={16} />
            </Button>
            <p className="inquiry-note">{car.available ? 'Opens an inquiry form with this car pre-selected. Add your pickup location and timing to see an estimated rental cost.' : 'This vehicle is rented or otherwise unavailable right now.'}</p>
          </div>
        </section>

        <section className="detail-information">
          <div className="specifications-section">
            <p className="product-eyebrow product-eyebrow-dark"><span />At a glance</p>
            <h2>Specifications</h2>
            <div className="specifications-grid">
              <Specification icon={Gauge} label="Engine" value={car.engine} />
              <Specification icon={Settings2} label="Transmission" value={car.transmission} />
              <Specification icon={Fuel} label="Fuel type" value={car.fuelType} />
              <Specification icon={UsersRound} label="Seating" value={`${car.seats} passengers`} />
              <Specification icon={Luggage} label="Luggage" value={car.luggage} />
              <Specification icon={Gauge} label="Included distance" value={car.dailyKm} />
            </div>
          </div>

          <div className="features-section">
            <p className="product-eyebrow product-eyebrow-dark"><span />Thoughtful details</p>
            <h2>Features</h2>
            <ul className="feature-list">
              {car.features.map((feature) => <li key={feature}><span aria-hidden="true">+</span>{feature}</li>)}
            </ul>
          </div>
        </section>

        <section className="related-cars-section">
          <div className="related-heading">
            <div><p className="product-eyebrow product-eyebrow-dark"><span />Keep exploring</p><h2>Similar cars</h2></div>
            <a href="/cars" className="related-all-link">View all cars <ArrowUpRight size={15} /></a>
          </div>
          <div className="cars-grid related-cars-grid">
            {fallbackRelated.map((relatedCar) => <CarCard car={relatedCar} key={relatedCar.id} />)}
          </div>
        </section>
      </div>
        {inquiryOpen && <CarInquiryModal car={car} onClose={() => setInquiryOpen(false)} />}
    </main>
  )
}
