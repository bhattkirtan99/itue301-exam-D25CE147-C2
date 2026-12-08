import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../AuthContext';

export default function BookParcelPage() {
  const [originHubId, setOriginHubId] = useState('');
  const [destinationCity, setDestinationCity] = useState('');
  const [weight, setWeight] = useState('');
  const [serviceType, setServiceType] = useState('standard');
  const [hubs, setHubs] = useState([]);
  const [loadingHubs, setLoadingHubs] = useState(true);
  const [hubError, setHubError] = useState('');
  const [error, setError] = useState('');
  const [trackingId, setTrackingId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { token, logout } = useAuth();
  const weightKg = Number(weight);
  const estimate = Math.round((50 + 20 * weightKg) * (serviceType === 'express' ? 1.5 : 1));
  const openHubs = hubs.filter(hub => hub.isOperational);

  useEffect(() => {
    const controller = new AbortController();
    api('/hubs', { signal: controller.signal })
      .then(setHubs)
      .catch(() => {
        if (!controller.signal.aborted) setHubError('Unable to load origin hubs. Reload to try again.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingHubs(false);
      });
    return () => controller.abort();
  }, []);

  async function book(event) {
    event.preventDefault();
    setSubmitting(true);
    setTrackingId('');
    setError('');
    try {
      const parcel = await api('/parcels', {
        method: 'POST', token, body: { originHubId, destinationCity, weightKg, serviceType },
      });
      setTrackingId(parcel.trackingId);
      setDestinationCity('');
      setWeight('');
    } catch (failure) {
      if (failure.status === 401) logout();
      else setError(failure.message);
    } finally {
      setSubmitting(false);
    }
  }

  return <section className="form-panel">
    <h1>Book a parcel</h1>
    <form onSubmit={book}>
      <label>Origin hub
        <select required value={originHubId} onChange={event => setOriginHubId(event.target.value)} disabled={loadingHubs || !openHubs.length}>
          <option value="">{loadingHubs ? 'Loading hubs…' : 'Choose a hub'}</option>
          {openHubs.map(hub => <option key={hub._id} value={hub._id}>{hub.name} · {hub.city}</option>)}
        </select>
      </label>
      {hubError && <p role="alert">{hubError}</p>}
      {!loadingHubs && !hubError && !openHubs.length && <p role="status">No hubs are currently open.</p>}
      <label>Destination city<input required value={destinationCity} onChange={event => setDestinationCity(event.target.value)} /></label>
      <label>Weight (kg)<input required type="number" min="0.1" max="30" step="any" value={weight} onChange={event => setWeight(event.target.value)} /></label>
      <label>Service type
        <select value={serviceType} onChange={event => setServiceType(event.target.value)}>
          <option value="standard">Standard</option><option value="express">Express</option>
        </select>
      </label>
      <output className="estimate">Estimated charge: ₹{estimate}</output>
      {error && <p role="alert">{error}</p>}
      <button disabled={submitting || !openHubs.length}>{submitting ? 'Booking…' : 'Book parcel'}</button>
    </form>
    {trackingId && <div className="confirmation" role="status">
      Parcel booked. Tracking ID <strong>{trackingId}</strong><br /><Link to="/my-parcels">View my parcels</Link>
    </div>}
  </section>;
}
