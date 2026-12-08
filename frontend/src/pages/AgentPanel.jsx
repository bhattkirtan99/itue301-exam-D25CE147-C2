import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../AuthContext';
import { api } from '../api';

const nextStatus = { booked: 'in-transit', 'in-transit': 'out-for-delivery', 'out-for-delivery': 'delivered' };

export default function AgentPanel() {
  const { token, role, logout } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const agent = role === 'agent';

  const refresh = useCallback(async () => {
    setData(await api('/operations', { token }));
  }, [token]);

  function handleError(failure) {
    if (failure.status === 401) logout();
    else setError(failure.message);
  }

  useEffect(() => {
    const controller = new AbortController();
    api('/operations', { token, signal: controller.signal }).then(setData).catch(failure => {
      if (controller.signal.aborted) return;
      if (failure.status === 401) logout();
      else setError(failure.message);
    });
    return () => controller.abort();
  }, [token, logout]);

  async function update(path, body, message) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (path) await api(path, { token, method: 'PATCH', body });
      await refresh();
      setNotice(message);
    } catch (failure) {
      handleError(failure);
    } finally {
      setBusy(false);
    }
  }

  const visible = data?.parcels.filter(parcel =>
    [parcel.trackingId, parcel.destinationCity, parcel.status].some(value => value.toLowerCase().includes(search.trim().toLowerCase())));
  return <section>
    <div className="page-heading"><h1>{agent ? 'Agent panel' : 'Admin overview'}</h1>
      <button className="secondary" disabled={busy} onClick={() => update(null, null, 'Overview refreshed.')}>Refresh</button>
    </div>
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status" className="confirmation">{notice}</p>}
    {!data && !error && <p role="status">Loading operations…</p>}
    {data && <>
      <div className="summary">
        <div><strong>{data.parcels.length}</strong> Total parcels</div>
        <div><strong>{data.parcels.filter(p => p.status === 'delivered').length}</strong> Delivered</div>
        <div><strong>{data.hubs.filter(h => h.isOperational).length}</strong> Open hubs</div>
      </div>
      <h2>Dispatch queue</h2>
      <label className="queue-search">Find a parcel<input type="search" placeholder="Tracking ID, city or status" value={search} onChange={e => setSearch(e.target.value)} /></label>
      <div className="parcel-grid">{visible.map(parcel => <article className="parcel-card" key={parcel._id}>
        <div className="card-top"><h3>{parcel.destinationCity}</h3><span className="pill blue">{parcel.status}</span></div>
        <p className="tracking">{parcel.trackingId}</p><p>{parcel.weightKg} kg · {parcel.serviceType} · ₹{parcel.charge}</p>
        {agent && nextStatus[parcel.status] && <button disabled={busy} onClick={() => update(
          '/parcels/' + parcel._id + '/status', { status: nextStatus[parcel.status] }, 'Parcel status updated.',
        )}>Mark {nextStatus[parcel.status]}</button>}
      </article>)}</div>
      {!visible.length && <p>{search ? 'No matching parcels.' : 'New bookings appear here. Refresh after a customer books.'}</p>}
      <h2 className="hub-title">Hub availability</h2>
      <div className="parcel-grid">{data.hubs.map(hub => <article className="parcel-card" key={hub._id}>
        <h3>{hub.name}</h3><p>{hub.city} · {hub.pincode}</p>
        <span className={'pill ' + (hub.isOperational ? 'green' : 'grey')}>{hub.isOperational ? 'Open' : 'Closed'}</span>
        {agent && <button className="secondary hub-action" disabled={busy} onClick={() => update(
          '/hubs/' + hub._id, { isOperational: !hub.isOperational }, 'Hub availability updated.',
        )}>{hub.isOperational ? 'Close hub' : 'Open hub'}</button>}
      </article>)}</div>
    </>}
  </section>;
}
