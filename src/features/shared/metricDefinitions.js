/** Metric definitions shown as tooltips, so every number on screen is explainable. */
export const METRIC_INFO = {
  total: 'Shipments created in the selected range (the cohort every other KPI on this page is measured against).',
  inTransit: 'Cohort shipments currently Picked Up, In Transit or Out for Delivery.',
  delivered: 'Cohort shipments whose current status is Delivered.',
  delayed: 'Cohort shipments currently in the Delayed status. Overdue shipments that have not been flagged are counted separately in Analytics.',
  successRate: 'Delivered ÷ (Delivered + Failed Delivery + Returned) — of cohort shipments that reached a delivery outcome, the share that was delivered.',
  onTimeRate: 'Delivered shipments whose delivery timestamp is at or before the estimated delivery, ÷ all delivered shipments. Shown as — when nothing was delivered.',
  avgDuration: 'Mean time from shipment creation to delivery, for delivered cohort shipments.',
  volume: 'Shipments created vs. shipments delivered per bucket (daily up to 45 days, weekly beyond). Delivered counts use the delivery date.',
  performance: 'Deliveries per bucket split into on-time and late, by delivery date.',
  status: 'Current status of the shipments created in the selected range.',
  carriers: 'Per-carrier performance for cohort shipments. Rates use the same definitions as the KPIs above.',
  delay: 'Delivered shipments grouped by how late they arrived, plus active shipments grouped by how far past their ETA they are.',
};
