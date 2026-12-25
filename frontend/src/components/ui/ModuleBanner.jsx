import Skeleton from './Skeleton';

function BannerTextSkeleton() {
  return (
    <>
      <Skeleton width={120} height={11} />
      <Skeleton width={260} height={26} className="skeleton-gap" />
      <Skeleton width={300} height={13} className="skeleton-gap" />
    </>
  );
}

/**
 * The banner at the top of a module page: icon tile, eyebrow, title and description, the page's main
 * actions, and an optional illustration that drops out on narrow screens.
 * `icon` and `illustration` are components (e.g. `CheckSquareIcon`, `TasksIllustration`).
 * `isLoading` keeps the banner's frame and shows placeholder lines until the page's record arrives.
 */
export default function ModuleBanner({
  icon: Icon,
  eyebrow,
  title,
  description,
  actions,
  illustration: Illustration,
  isLoading = false,
}) {
  return (
    <section className="module-banner" aria-busy={isLoading || undefined}>
      {Icon && (
        <span className="module-banner-icon" aria-hidden="true">
          <Icon size={28} />
        </span>
      )}
      <div className="module-banner-text">
        {isLoading ? (
          <BannerTextSkeleton />
        ) : (
          <>
            <div className="module-banner-eyebrow">{eyebrow}</div>
            <h2 className="module-banner-title">{title}</h2>
            {description && <p className="module-banner-sub">{description}</p>}
          </>
        )}
      </div>
      {actions && !isLoading && <div className="module-banner-actions">{actions}</div>}
      {Illustration && <Illustration className="module-banner-illustration" />}
    </section>
  );
}
