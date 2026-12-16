import { ArrowUpRight } from 'lucide-react'
import { Button } from '../ui/Button.jsx'
import { useAppData } from '../../context/AppDataContext.jsx'

export default function AboutPreview() {
  const { content } = useAppData()
  const highlights = content.aboutHighlights.split(/\r?\n/).map((item) => item.trim()).filter(Boolean)
  return (
    <section className="about-section" id="about">
      <div className="about-top page-frame">
        <div className="about-left">
          <p className="eyebrow eyebrow-dark"><span className="eyebrow-line" />The EasyRide experience</p>
          <h2>{content.aboutHeadline}</h2>
          <p className="about-small">{content.aboutText}</p>
        </div>
        <div className="about-right">
          <span className="about-mark">A better way to go</span>
          <p>{content.aboutText}</p>
          {highlights.length > 0 && <ul className="about-managed-highlights">{highlights.map((item) => <li key={item}>{item}</li>)}</ul>}
          <Button variant="primary" asChild>
            <a href="#experiences">Know More About Us <ArrowUpRight size={16} /></a>
          </Button>
        </div>
      </div>

      <div className="journey-feature page-frame" id="experiences">
        <div className="feature-side feature-side-left">
          <span className="feature-number">01</span>
          <h3>Made for<br />the moment.</h3>
          <p>One thoughtful detail at a time, we make getting there part of the experience.</p>
        </div>
        <div className="feature-image-wrap">
          <img
            className="feature-image"
            src="https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1800&q=90"
            alt="Classic sports car ready for a memorable journey"
            loading="lazy"
          />
          <span className="image-caption">Take the scenic route <span>—</span> EasyRide</span>
        </div>
        <div className="feature-side feature-side-right" id="locations">
          <span className="feature-number">02</span>
          <h3>Find your<br />own way.</h3>
          <p>From city streets to the open road, start wherever your story takes you.</p>
        </div>
      </div>

      <div className="about-foot page-frame">
        <span>Designed for wherever life takes you</span>
        <span className="about-foot-line" />
        <span>EasyRide <span className="brand-period">/</span> 2026</span>
      </div>
    </section>
  )
}
