import { Link } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function NavBar() {
  const { customer, token, role, logout } = useAuth();
  return <header className="site-header">
    <nav className="container" aria-label="Main navigation">
      <Link className="brand" to="/">SwiftParcel</Link>
      <div className="nav-links">
        {role === 'customer' && <><Link to="/book">Book a parcel</Link><Link to="/my-parcels">My parcels</Link></>}
        {role === 'agent' && <Link to="/agent">Agent panel</Link>}
        {role === 'admin' && <Link to="/admin">Admin overview</Link>}
        {token && <><span>{customer.name}</span><button className="secondary" onClick={logout}>Sign out</button></>}
      </div>
    </nav>
  </header>;
}
