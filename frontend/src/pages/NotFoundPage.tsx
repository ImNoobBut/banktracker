import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="card mx-auto max-w-lg space-y-3 text-center">
      <h2 className="page-title">Page not found</h2>
      <p className="muted">That address is not part of the savings app.</p>
      <Link className="btn-primary" to="/">
        Back to dashboard
      </Link>
    </div>
  );
}
