import { Link } from "@tanstack/react-router";
import { Compass } from "lucide-react";

export function NotFoundPage() {
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="max-w-md text-center">
        <Compass className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Page not found
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          The page you&apos;re looking for doesn&apos;t exist.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <Link to="/" className="btn-primary text-sm">
            Go home
          </Link>
          <Link to="/docs" className="btn-secondary text-sm">
            Read the docs
          </Link>
        </div>
      </div>
    </div>
  );
}
