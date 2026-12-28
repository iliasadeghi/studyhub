import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="max-w-md py-16">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p className="mt-2 text-muted">The page may have moved, or the link may be wrong.</p>
      <Link
        to="/"
        className="mt-6 inline-flex h-10 items-center rounded-md bg-accent px-4 text-sm font-semibold text-accent-fg hover:bg-accent-hover"
      >
        Back to dashboard
      </Link>
    </div>
  );
}
