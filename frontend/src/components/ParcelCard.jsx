const statusColors = {
  booked: 'blue',
  'in-transit': 'orange',
  'out-for-delivery': 'purple',
  delivered: 'green',
  cancelled: 'grey',
};

export default function ParcelCard({ trackingId, destinationCity, weightKg, serviceType, status, charge, onCancel }) {
  return <article className="parcel-card">
    <div className="card-top">
      <h2>{destinationCity}</h2>
      <span className={`pill ${statusColors[status]}`}>{status}</span>
    </div>
    <p className="tracking">{trackingId}</p>
    <dl className="parcel-details">
      <div><dt>Weight</dt><dd>{weightKg} kg</dd></div>
      <div><dt>Service</dt><dd>{serviceType === 'express' ? <span className="pill express">EXPRESS</span> : 'Standard'}</dd></div>
      <div><dt>Charge</dt><dd>₹{charge}</dd></div>
    </dl>
    {status === 'booked' && <button className="secondary cancel" onClick={() => onCancel(trackingId)}>Cancel</button>}
  </article>;
}
