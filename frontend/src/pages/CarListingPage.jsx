import { useMemo, useState } from 'react'
import { ArrowDownWideNarrow, Search, SlidersHorizontal } from 'lucide-react'
import CarCard from '../components/cars/CarCard.jsx'
import { useAppData } from '../context/AppDataContext.jsx'

const initialFilters = {
  search: '',
  category: '',
  transmission: '',
  fuelType: '',
  availability: '',
  minPrice: '',
  maxPrice: '',
  sort: 'newest',
}

function FilterSelect({ label, value, onChange, options }) {
  return (
    <label className="filter-field">
      <span>{label}</span>
      <select value={value} onChange={onChange}>
        <option value="">All {label.toLowerCase()}</option>
        {options.map((option) => <option value={option.value ?? option} key={option.value ?? option}>{option.label ?? option}</option>)}
      </select>
    </label>
  )
}

export default function CarListingPage() {
  const [filters, setFilters] = useState(initialFilters)
  const { inventory, settings, isLoading, carsError, refreshData } = useAppData()
  const unit = settings.pricingUnit === 'trip' ? 'trip' : 'day'
  const categories = [...new Set(inventory.flatMap((car) => [car.category, car.bodyType]))].sort()

  const filteredCars = useMemo(() => {
    const search = filters.search.trim().toLowerCase()
    const filtered = inventory.filter((car) => {
      const matchesSearch = !search || `${car.name} ${car.category} ${car.bodyType}`.toLowerCase().includes(search)
      const matchesCategory = !filters.category || car.category === filters.category || car.bodyType === filters.category
      const matchesTransmission = !filters.transmission || car.transmission === filters.transmission
      const matchesFuel = !filters.fuelType || car.fuelType === filters.fuelType
      const matchesAvailability = !filters.availability || car.available === (filters.availability === 'available')
      const matchesMin = !filters.minPrice || car.pricePerDay >= Number(filters.minPrice)
      const matchesMax = !filters.maxPrice || car.pricePerDay <= Number(filters.maxPrice)
      return matchesSearch && matchesCategory && matchesTransmission && matchesFuel && matchesAvailability && matchesMin && matchesMax
    })

    return filtered.sort((a, b) => {
      if (filters.sort === 'price-low') return a.pricePerDay - b.pricePerDay
      if (filters.sort === 'price-high') return b.pricePerDay - a.pricePerDay
      return b.listedAt.localeCompare(a.listedAt)
    })
  }, [filters, inventory])

  const updateFilter = (key) => (event) => setFilters((current) => ({ ...current, [key]: event.target.value }))

  return (
    <main className="cars-page">
      <section className="cars-page-heading page-frame">
        <div>
          <p className="product-eyebrow"><span />The EasyRide collection</p>
          <h1>Find a Car</h1>
          <p className="cars-page-subtitle">A car for every plan. Find the right fit for the road ahead.</p>
        </div>
        <p className="cars-page-note">Thoughtfully chosen.<br />Ready when you are.</p>
      </section>

      <section className="car-catalog page-frame" aria-label="Search and browse vehicles">
        <aside className="filters-panel">
          <div className="filters-heading"><SlidersHorizontal size={16} /><h2>Refine your search</h2></div>
          <FilterSelect label="Category / body type" value={filters.category} onChange={updateFilter('category')} options={categories} />
          <FilterSelect label="Transmission" value={filters.transmission} onChange={updateFilter('transmission')} options={['Automatic', 'Manual']} />
          <FilterSelect label="Fuel type" value={filters.fuelType} onChange={updateFilter('fuelType')} options={['Petrol', 'Diesel', 'Hybrid', 'Electric']} />
          <FilterSelect
            label="Availability"
            value={filters.availability}
            onChange={updateFilter('availability')}
            options={[{ value: 'available', label: 'Available now' }, { value: 'unavailable', label: 'Currently booked' }]}
          />

          <fieldset className="price-filter">
            <legend>{unit === 'day' ? 'Price per day range' : 'Price per trip range'}</legend>
            <div className="price-inputs">
              <label><span>Minimum</span><input type="number" min="0" inputMode="numeric" placeholder="R 0" value={filters.minPrice} onChange={updateFilter('minPrice')} /></label>
              <label><span>Maximum</span><input type="number" min="0" inputMode="numeric" placeholder="No limit" value={filters.maxPrice} onChange={updateFilter('maxPrice')} /></label>
            </div>
          </fieldset>

          <button className="reset-filters" type="button" onClick={() => setFilters(initialFilters)}>Reset filters</button>
        </aside>

        <div className="listing-results">
          <div className="results-toolbar">
            <label className="car-search">
              <Search size={17} aria-hidden="true" />
              <input type="search" value={filters.search} onChange={updateFilter('search')} placeholder="Search make or model" aria-label="Search make or model" />
            </label>
            <label className="sort-field">
              <ArrowDownWideNarrow size={16} aria-hidden="true" />
              <span className="sr-only">Sort cars</span>
              <select value={filters.sort} onChange={updateFilter('sort')}>
                <option value="newest">Newest first</option>
                <option value="price-low">Price: low to high</option>
                <option value="price-high">Price: high to low</option>
              </select>
            </label>
          </div>

          <div className="results-summary" aria-live="polite">
            <span><strong>{filteredCars.length}</strong> {filteredCars.length === 1 ? 'vehicle' : 'vehicles'} to explore</span>
            <span>Prices shown in {settings.currency || 'ZAR'}</span>
          </div>

          {isLoading ? <div className="empty-cars-state"><h2>Loading vehicles</h2><p>Getting the latest listings from EasyRide.</p></div> : carsError ? <div className="empty-cars-state"><h2>Vehicles could not be loaded</h2><p>{carsError}</p><button className="reset-filters reset-empty-filters" type="button" onClick={refreshData}>Try again</button></div> : filteredCars.length > 0 ? (
            <div className="cars-grid">
              {filteredCars.map((car) => <CarCard car={car} key={car.id} />)}
            </div>
          ) : inventory.length === 0 ? (
            <div className="empty-cars-state">
              <span className="empty-state-icon"><Search size={21} /></span>
              <h2>No vehicles are listed yet</h2>
              <p>Check back soon for new cars from EasyRide.</p>
            </div>
          ) : (
            <div className="empty-cars-state">
              <span className="empty-state-icon"><Search size={21} /></span>
              <h2>No cars match those filters</h2>
              <p>Try widening your price range or clearing a filter to see more options.</p>
              <button className="reset-filters reset-empty-filters" type="button" onClick={() => setFilters(initialFilters)}>Reset filters</button>
            </div>
          )}
        </div>
      </section>
    </main>
  )
}
