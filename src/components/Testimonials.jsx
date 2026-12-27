import { useId, useState } from "react";
import { ArrowUpRight, ChevronDown, Star } from "lucide-react";
import useSiteContent from "../hooks/useSiteContent";
import { reviewSection } from "../utils/reviewContent";
import "./Testimonials.css";

function Stars({ rating = 5 }) {
  const id = useId().replaceAll(":", "");
  return <span className="google-reviews__stars" role="img" aria-label={`${rating} out of 5 stars`}>
    {Array.from({ length: 5 }, (_, i) => {
      const fill = `${Math.max(0, Math.min(1, rating - i)) * 100}%`;
      return <Star key={i} size={16} fill={`url(#review-star-${id}-${i})`} strokeWidth={1} aria-hidden="true"><defs><linearGradient id={`review-star-${id}-${i}`}><stop offset={fill} stopColor="currentColor" /><stop offset={fill} stopColor="currentColor" stopOpacity="0" /></linearGradient></defs></Star>;
    })}
  </span>;
}

function ReviewCard({ review }) {
  const initials = review.name.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
  return <article className="google-review">
    <div className="google-review__top"><Stars rating={review.rating} /><span className="google-review__source">{review.source === "google" ? "Google review" : "Customer review"}</span></div>
    {review.text
      ? <blockquote><p>“{review.text}”</p></blockquote>
      : <p className="google-review__rating-only">Left a {review.rating}-star rating{review.source === "google" ? " on Google" : ""}.</p>}
    <div className="google-review__person">
      <span className="google-review__avatar" aria-hidden="true">{initials}</span>
      <div className="google-review__identity"><h3>{review.name}</h3><span>{review.isExcerpt ? "Review excerpt" : review.text ? (review.source === "google" ? "Google reviewer" : "Customer review") : "Rating only"}</span></div>
      {review.source === "google" && review.profileUrl && <a className="google-review__link" href={review.profileUrl} target="_blank" rel="noopener noreferrer" aria-label={`View ${review.name}’s reviews on Google (opens in a new tab)`}><ArrowUpRight size={19} aria-hidden="true" /></a>}
    </div>
  </article>;
}

export default function Testimonials() {
  const [expanded, setExpanded] = useState(false);
  const { homeSectionsContent } = useSiteContent();
  const section = reviewSection(homeSectionsContent?.testimonials);
  const { rating, totalReviews, profileUrl, items: reviews, checkedAt } = section;
  const checkedDate = /^\d{4}-\d{2}-\d{2}$/.test(checkedAt || "") ? new Date(`${checkedAt}T00:00:00Z`) : null;
  const checkedOn = checkedDate && Number.isFinite(checkedDate.getTime()) ? new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(checkedDate) : "";
  const showSummary = section.showGoogleSummary !== false && Boolean(profileUrl);
  if (section.enabled === false || !reviews.length) return null;
  return <section id="google-reviews" className="google-reviews" aria-labelledby="google-reviews-title">
    <div className="wf-container">
      <div className="google-reviews__heading">
        <div><p className="google-reviews__eyebrow">{section.eyebrow}</p><h2 id="google-reviews-title">{section.title}{section.titleAccent && <><br /><span>{section.titleAccent}</span></>}</h2></div>
        <p>{section.subtitle}</p>
      </div>
      <div className={`google-reviews__layout${showSummary ? "" : " google-reviews__layout--no-summary"}`}>
        {showSummary && <aside className="google-reviews__summary" aria-label="Google rating summary">
          <span className="google-reviews__platform">Google reviews <ArrowUpRight size={18} aria-hidden="true" /></span>
          <div className="google-reviews__score"><strong>{rating.toFixed(1)}</strong><span>/ 5</span></div>
          <Stars rating={rating} />
          <p className="google-reviews__count">Based on {totalReviews} Google reviews</p>
          <div className="google-reviews__rule" />
          <p className="google-reviews__invitation">A property decision is personal.<br />Hear from people we’ve helped.</p>
          <a href={profileUrl} target="_blank" rel="noopener noreferrer" className="google-reviews__cta">Read reviews on Google <ArrowUpRight size={18} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>
          <p className="google-reviews__checked">{checkedOn && <>Rating checked {checkedOn}</>}</p>
        </aside>}
        <div>
          <div className="google-reviews__grid">{reviews.slice(0, 6).map(review => <ReviewCard key={review.id || `${review.name}-${reviews.indexOf(review)}`} review={review} />)}</div>
          <div id="more-google-reviews">{expanded && <div className="google-reviews__grid google-reviews__more">{reviews.slice(6).map(review => <ReviewCard key={review.id || `${review.name}-${reviews.indexOf(review)}`} review={review} />)}</div>}</div>
          <div className="google-reviews__bottom">
            <p>Reviews shared by our customers. Google excerpts link to the original reviewer profiles.</p>
            {reviews.length > 6 && <button type="button" aria-expanded={expanded} aria-controls="more-google-reviews" onClick={() => setExpanded(value => !value)}>{expanded ? "Show fewer reviews" : `See all ${reviews.length} reviews`}<ChevronDown size={17} aria-hidden="true" className={expanded ? "is-expanded" : ""} /></button>}
          </div>
        </div>
      </div>
    </div>
  </section>;
}
