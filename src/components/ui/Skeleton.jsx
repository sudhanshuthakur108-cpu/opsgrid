export const Skeleton = ({ width = '100%', height = 14, radius, style }) => (
  <span className="skeleton" style={{ display: 'block', width, height, borderRadius: radius, ...style }} aria-hidden="true" />
);

/** Page-level loading placeholder shown while a route chunk loads. */
export function PageSkeleton() {
  return (
    <div className="page" aria-busy="true" aria-label="Loading">
      <div className="stack" style={{ gap: 8 }}>
        <Skeleton width={220} height={24} />
        <Skeleton width={360} height={14} />
      </div>
      <div className="grid grid--kpi">
        {Array.from({ length: 6 }, (_, i) => (
          <div className="card kpi" key={i}>
            <Skeleton width="60%" />
            <Skeleton width="45%" height={26} />
            <Skeleton width="70%" height={12} />
          </div>
        ))}
      </div>
      <div className="grid grid--2">
        {[0, 1].map((i) => (
          <div className="card card__body" key={i}>
            <Skeleton width="40%" height={16} />
            <Skeleton height={220} style={{ marginTop: 16 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
