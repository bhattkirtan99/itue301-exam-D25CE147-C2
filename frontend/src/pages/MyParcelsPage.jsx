import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import ParcelCard from '../components/ParcelCard';

const statuses = ['booked', 'in-transit', 'out-for-delivery', 'delivered', 'cancelled'];

export default function MyParcelsPage() {
  const { token, logout, role } = useAuth();
  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(role === 'customer');
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const visible = parcels.filter(parcel => !filter || parcel.status === filter);

  useEffect(() => {
    if (role !== 'customer') return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    api('/parcels/my', { token, signal: controller.signal })
      .then(setParcels)
      .catch(failure => {
        if (controller.signal.aborted) return;
        if (failure.status === 401) logout();
        else setError('Unable to load your parcels. Please try again.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [token, logout, role]);

  async function cancel(trackingId) {
    setError('');
    try {
      const updated = await api(`/parcels/${encodeURIComponent(trackingId)}/cancel`, { method: 'PATCH', token });
      setParcels(current => current.map(parcel => parcel.trackingId === trackingId ? updated : parcel));
    } catch (failure) {
      if (failure.status === 401) logout();
      else setError(failure.message);
    }
  }

  if (role !== 'customer') return <h1>My parcels</h1>;

  return <section>
    <div className="page-heading">
      <h1>My parcels</h1>
      <Link className="button" to="/book">Book a parcel</Link>
    </div>
    <label className="filter">Filter by status
      <select value={filter} onChange={event => setFilter(event.target.value)}>
        <option value="">All</option>
        {statuses.map(status => <option key={status} value={status}>{status}</option>)}
      </select>
    </label>
    {loading && <p role="status">Loading your parcels…</p>}
    {error && <p role="alert">{error}</p>}
    {!loading && !error && !visible.length && <p>{filter ? 'No parcels with this status.' : 'You have no parcels yet.'}</p>}
    <div className="parcel-grid">
      {visible.map(parcel => <ParcelCard key={parcel.trackingId} {...parcel} onCancel={cancel} />)}
    </div>
  </section>;
}
