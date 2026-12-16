import { ArrowDown, ArrowUpRight, MoveUpRight } from 'lucide-react'
import { Button } from '../ui/Button.jsx'
import CarGallery from './CarGallery.jsx'
import { useAppData } from '../../context/AppDataContext.jsx'

export default function Hero() {
  const { content } = useAppData()
  return (
    <section className="hero" id="home">
      <div className="hero-photo" role="img" aria-label="Luxury sports car ready for an open road" />
      <div className="hero-shade" />
      <div className="hero-content page-frame">
        <div className="hero-copy">
          <h1 className="hero-managed-headline">{content.heroHeadline}</h1>
          <p className="hero-description">{content.heroSubtext}</p>
          <div className="hero-actions">
            <Button asChild>
              <a href="/cars">Explore Our Fleet <ArrowUpRight size={16} /></a>
            </Button>
            <a className="text-link" href="#about">Discover More <span><MoveUpRight size={14} /></span></a>
          </div>
        </div>

        <aside className="hero-note">
          <div className="note-topline"><span>EasyRide, your way</span><span className="note-dot" /></div>
          <h2>Your Dream Car.<br />Your Road. Your Moment.</h2>
          <p>Experience exceptional vehicles, premium comfort, and a seamless rental experience with EasyRide.</p>
          <div className="note-bottom">Premium Vehicles. Exceptional Experiences.</div>
        </aside>

        <div className="hero-bottom">
          <CarGallery />
          <a href="#about" className="scroll-cue"><span>Scroll to explore</span><ArrowDown size={15} /></a>
        </div>
      </div>
      <div className="hero-count" aria-hidden="true"><span>01</span> / 04</div>
    </section>
  )
}
