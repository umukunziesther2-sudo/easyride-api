import { ArrowUpRight, Fuel, Gauge, Settings2, UsersRound } from 'lucide-react'
import { Button } from '../ui/Button.jsx'
import { formatPrice } from '../../lib/formatters.js'
import { useAppData } from '../../context/AppDataContext.jsx'

const specs = [
  { key: 'transmission', icon: Settings2 },
  { key: 'seats', icon: UsersRound, format: (value) => `${value} seats` },
  { key: 'fuelType', icon: Fuel },
  { key: 'dailyKm', icon: Gauge },
]

export default function CarCard({ car }) {
  const { settings } = useAppData()
  const unit = settings.pricingUnit === 'trip' ? 'trip' : 'day'
  const estimate = unit === 'day' ? car.pricePerDay * 7 : car.pricePerDay
  return (
    <article className="car-card">
      <a className="car-card-image" href={`/cars/${car.id}`} aria-label={`View ${car.name} details`}>
            {car.image && <img src={car.image} alt={`${car.name}, ${car.year}`} loading="lazy" />}
        <span className={`availability-badge${car.available ? '' : ' is-unavailable'}`}>
          <span className="availability-dot" />{car.available ? 'Available' : 'Currently booked'}
        </span>
        <span className="car-category">{car.category}</span>
      </a>

      <div className="car-card-content">
        <div className="car-card-title-row">
          <div>
            <p className="car-year">{car.year} <span>·</span> {car.bodyType}</p>
            <h2><a href={`/cars/${car.id}`}>{car.name}</a></h2>
          </div>
          <div className="car-daily-price"><strong>{formatPrice(car.pricePerDay, settings.currency)}</strong><span>/ {unit}</span></div>
        </div>

        <div className="car-card-specs">
          {specs.map(({ key, icon: Icon, format }) => (
            <span className="car-spec" key={key}><Icon size={14} strokeWidth={1.7} />{format ? format(car[key]) : car[key]}</span>
          ))}
        </div>

        <div className="car-card-bottom">
          <div className="week-estimate"><span>{unit === 'day' ? '7 day estimate' : 'Trip rate'}</span><strong>{formatPrice(estimate, settings.currency)}</strong></div>
          <Button variant="outline" asChild className="car-detail-button">
            <a href={`/cars/${car.id}`}>View Details <ArrowUpRight size={15} /></a>
          </Button>
        </div>
      </div>
    </article>
  )
}
